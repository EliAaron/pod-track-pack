import { join } from "node:path";
import type { SourceKindId } from "@shared/sources/source-kinds";
import { PlainFailure } from "../../failures/plain-failure";
import { downloadWebFileResumably } from "../../network/web-file-downloads";
import { fetchEpisodeSoundFile } from "../episode-files/episode-sound-file";
import { sortLatestFirst } from "../episode-order";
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
import type { KolelChannel } from "./kolel-answers";
import { createKolelChannelLink, readKolelLink, type KolelLink } from "./kolel-links";
import {
  advanceReading,
  getOlderPart,
  LATEST_PART,
  readReadingState,
  toListState,
} from "./kolel-list-parts";
import {
  fetchKolelChannel,
  fetchKolelChannelByName,
  fetchKolelVideo,
  fetchKolelVideoPage,
} from "./kolel-site";

const KIND_ID: SourceKindId = "kolel";

/** The key of a channel's number in a source's locator. */
const CHANNEL_ID_LOCATOR_KEY = "channelId";

/** The one quality Kolel has a video in: its own file. */
const OWN_FILE_QUALITY = { id: "original", label: "Original" } as const;

const VIDEO_FILE_NAME = "video.mp4";

/** Creates the kind of source that is a channel on Kolel. A video's link leads to the video's channel. */
export function createKolelKind(): SourceKind {
  return new KolelKind();
}

class KolelKind implements SourceKind {
  readonly id = KIND_ID;

  recognize(link: string): RecognizedLink | null {
    const kolelLink = readKolelLink(link);
    return kolelLink === null
      ? null
      : { kindId: KIND_ID, link: kolelLink.link, isOfOneItem: kolelLink.form === "video" };
  }

  async describe(link: RecognizedLink, signal: AbortSignal): Promise<SourceDescription> {
    const { channel, linkedEpisodeId } = await findChannel(requireKolelLink(link), signal);
    return {
      kindId: KIND_ID,
      link: createKolelChannelLink(channel.id),
      name: channel.name,
      pictureUrl: channel.pictureUrl,
      locator: { [CHANNEL_ID_LOCATOR_KEY]: channel.id },
      listing: await listLatest(channel.id, {}, signal),
      linkedEpisodeId,
    };
  }

  listEpisodes({ source, range, listState, signal }: EpisodeListRequest): Promise<EpisodeListing> {
    const channelId = source.locator[CHANNEL_ID_LOCATOR_KEY];
    if (channelId === undefined) {
      throw new Error(`The Kolel source "${source.link}" has no channel number.`);
    }
    return range === "latest"
      ? listLatest(channelId, listState, signal)
      : listOlder(channelId, listState, signal);
  }

  /** Fetches the video file: Kolel has no sound apart from it. */
  fetchSound(request: SoundFetchRequest): Promise<FetchedSound> {
    return fetchEpisodeSoundFile(request);
  }

  async describeItem(link: RecognizedLink, signal: AbortSignal): Promise<LinkedItemDescription> {
    const kolelLink = requireKolelLink(link);
    if (kolelLink.form !== "video") {
      throw new PlainFailure("This link is of a whole channel, not of one video.");
    }
    const video = await fetchKolelVideo(kolelLink.videoId, signal);
    return {
      kindId: KIND_ID,
      episode: video.episode,
      sourceName: video.channel.name,
      pictureUrl: video.pictureUrl,
      videoQualities: [{ ...OWN_FILE_QUALITY, estimatedSizeBytes: video.fileSizeBytes }],
      audioFormats: [],
    };
  }

  async fetchVideo(request: VideoFetchRequest): Promise<{ filePath: string }> {
    const { mediaUrl } = request.episode;
    if (mediaUrl === null) {
      throw new PlainFailure("This video has no file.");
    }
    const filePath = join(request.targetFolderPath, VIDEO_FILE_NAME);
    await downloadWebFileResumably(mediaUrl, filePath, {
      signal: request.signal,
      onProgress: request.onProgress,
    });
    return { filePath };
  }
}

/** Finds the channel a link leads to, and for a video's link the video's id as an episode. */
async function findChannel(
  link: KolelLink,
  signal: AbortSignal,
): Promise<{ channel: KolelChannel; linkedEpisodeId: string | null }> {
  switch (link.form) {
    case "channel":
      return { channel: await fetchKolelChannel(link.channelId, signal), linkedEpisodeId: null };
    case "namedChannel":
      return {
        channel: await fetchKolelChannelByName(link.channelName, signal),
        linkedEpisodeId: null,
      };
    case "video": {
      const { channel, episode } = await fetchKolelVideo(link.videoId, signal);
      return { channel, linkedEpisodeId: episode.id };
    }
  }
}

/**
 * Lists a channel's latest videos: all of them where they come in one part. Fails plainly when none come,
 * so that a list known so far is never replaced by an empty one.
 */
async function listLatest(
  channelId: string,
  listState: Readonly<Record<string, string>>,
  signal: AbortSignal,
): Promise<EpisodeListing> {
  const page = await fetchKolelVideoPage(channelId, LATEST_PART, signal);
  if (page.listedCount === 0) {
    throw new PlainFailure("Kolel lists no videos on this channel.");
  }
  const reading = advanceReading(readReadingState(listState), {
    startIndex: LATEST_PART.startIndex,
    ...page,
  });
  return {
    episodes: sortLatestFirst(page.episodes),
    coverage: page.listedCount >= page.totalCount ? "all" : "part",
    hasOlder: reading.unreadCount > 0,
    listState: toListState(reading),
  };
}

/** Lists a channel's next older videos after those read so far. */
async function listOlder(
  channelId: string,
  listState: Readonly<Record<string, string>>,
  signal: AbortSignal,
): Promise<EpisodeListing> {
  const previousReading = readReadingState(listState);
  if (previousReading === null) {
    return listLatest(channelId, listState, signal);
  }
  const part = getOlderPart(previousReading);
  const page = await fetchKolelVideoPage(channelId, part, signal);
  const reading = advanceReading(previousReading, { startIndex: part.startIndex, ...page });
  // Nothing came where more was expected: the list ends here
  const hasOlder = page.listedCount > 0 && reading.unreadCount > 0;
  return {
    episodes: sortLatestFirst(page.episodes),
    coverage: "part",
    hasOlder,
    listState: toListState(hasOlder ? reading : { ...reading, unreadCount: 0 }),
  };
}

function requireKolelLink(link: RecognizedLink): KolelLink {
  const kolelLink = readKolelLink(link.link);
  if (kolelLink === null) {
    throw new PlainFailure("This is not a Kolel link.");
  }
  return kolelLink;
}
