import type { SourceKindId } from "@shared/sources/source-kinds";
import { PlainFailure } from "../../failures/plain-failure";
import type {
  EpisodeListing,
  EpisodeListRequest,
  FetchedSound,
  LinkedItemDescription,
  RecognizedLink,
  SoundFetchRequest,
  SourceDescription,
  SourceKind,
  VideoFetchRequest,
} from "../source-kind";
import { readYoutubeLink, type YoutubeLink } from "./youtube-links";
import { YoutubeListReader } from "./youtube-list-reader";
import { YoutubeLister } from "./youtube-lister";
import { getPlaceOfLink } from "./youtube-places";
import { findChannelOfVideo } from "./youtube-video-owner";
import { YoutubeVideos } from "./youtube-videos";
import { YtDlpRunner, type YtDlpRunnerDependencies } from "./yt-dlp-runner";

const KIND_ID: SourceKindId = "youtube";

/** The name shown for a video whose channel yt-dlp doesn't name. */
const UNNAMED_CHANNEL_NAME = "YouTube";

/**
 * Creates the kind of source that is a YouTube channel or playlist, read through yt-dlp. A video's link
 * leads to the video's channel.
 */
export function createYoutubeKind(dependencies: YtDlpRunnerDependencies): SourceKind {
  const runner = new YtDlpRunner(dependencies);
  return new YoutubeKind(
    new YoutubeLister(new YoutubeListReader(runner)),
    new YoutubeVideos(runner),
  );
}

class YoutubeKind implements SourceKind {
  readonly id = KIND_ID;

  constructor(
    private readonly lister: YoutubeLister,
    private readonly videos: YoutubeVideos,
  ) {}

  recognize(link: string): RecognizedLink | null {
    const youtubeLink = readYoutubeLink(link);
    return youtubeLink === null
      ? null
      : { kindId: KIND_ID, link: youtubeLink.link, isOfOneItem: youtubeLink.form === "video" };
  }

  async describe(link: RecognizedLink, signal: AbortSignal): Promise<SourceDescription> {
    const youtubeLink = requireYoutubeLink(link);
    const placeLink =
      youtubeLink.form === "video"
        ? await findChannelOfVideo(youtubeLink.videoId, signal)
        : youtubeLink;
    const description = await this.lister.describePlace(getPlaceOfLink(placeLink), signal);
    return {
      kindId: KIND_ID,
      link: placeLink.link,
      ...description,
      linkedEpisodeId: youtubeLink.form === "video" ? youtubeLink.videoId : null,
    };
  }

  listEpisodes(request: EpisodeListRequest): Promise<EpisodeListing> {
    return request.range === "latest"
      ? this.lister.listLatest(request)
      : this.lister.listOlder(request);
  }

  fetchSound(request: SoundFetchRequest): Promise<FetchedSound> {
    return this.videos.fetchSound(request);
  }

  async describeItem(link: RecognizedLink, signal: AbortSignal): Promise<LinkedItemDescription> {
    const youtubeLink = requireYoutubeLink(link);
    if (youtubeLink.form !== "video") {
      throw new PlainFailure(`This link is of a whole ${youtubeLink.form}, not of one video.`);
    }
    const facts = await this.videos.describe(youtubeLink.videoId, signal);
    return {
      kindId: KIND_ID,
      episode: facts.episode,
      sourceName: facts.channelName ?? UNNAMED_CHANNEL_NAME,
      pictureUrl: facts.pictureUrl,
      videoQualities: facts.videoQualities,
      audioFormats: facts.audioFormats,
    };
  }

  fetchVideo(request: VideoFetchRequest): Promise<{ filePath: string }> {
    return this.videos.fetchVideo(request);
  }
}

function requireYoutubeLink(link: RecognizedLink): YoutubeLink {
  const youtubeLink = readYoutubeLink(link.link);
  if (youtubeLink === null) {
    throw new PlainFailure("This is not a YouTube link.");
  }
  return youtubeLink;
}
