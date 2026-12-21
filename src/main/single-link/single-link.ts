import { getSoundQuality, type DownloadSettings } from "@shared/downloads/download-settings";
import { createEpisodeKey } from "@shared/episodes/episode";
import { estimateSoundSizeBytes } from "@shared/episodes/size-estimate";
import type { LinkedItem } from "@shared/single-link/linked-item";
import { SOURCE_KINDS } from "@shared/sources/source-kinds";
import type { SoundDownloadRequest } from "../downloads/sound-download-request";
import type { VideoDownloadRequest } from "../downloads/video-download-task";
import { PlainFailure } from "../failures/plain-failure";
import type {
  LinkedItemDescription,
  RecognizedLink,
  SourceKindLookup,
} from "../sources/source-kind";

/** How many described items are kept for the case that they are downloaded. */
const KEPT_ITEM_COUNT = 20;

const NOT_ONE_ITEM_REASON =
  "This is not the link of one episode or video. Paste the link of one YouTube video, or of one " +
  "episode on Apple Podcasts or Podcast Addict. A whole show or channel is added on the Channels screen.";

/** What the single link feature works with. */
interface SingleLinkDependencies {
  sourceKinds: SourceKindLookup;
  /** The download settings as they are when asked. */
  getDownloadSettings: () => DownloadSettings;
  /** Puts sound downloads into the download queue. */
  queueSoundDownloads: (requests: SoundDownloadRequest[]) => void;
  /** Puts a video download into the download queue. */
  queueVideoDownload: (request: VideoDownloadRequest) => void;
}

/**
 * Downloads one episode or video from its pasted link, without a channel: describes what the link is of
 * through its kind of source, then queues it as sound for the player or as a video file. Every request
 * fails with a `PlainFailure` whose reason the user can read.
 */
export class SingleLink {
  /** The latest described items, by their tidy links, so downloading one doesn't ask its source again. */
  private readonly descriptionsByLink = new Map<string, LinkedItemDescription>();
  private readonly stopController = new AbortController();

  constructor(private readonly dependencies: SingleLinkDependencies) {}

  /** Finds the one episode or video a pasted link is of. */
  async describe(link: string): Promise<LinkedItem> {
    const recognizedLink = this.recognizeItemLink(link);
    const description = await this.describeAndKeep(recognizedLink);
    const { soundQualityId } = this.dependencies.getDownloadSettings();
    const { episode } = description;
    return {
      link: recognizedLink.link,
      episodeKey: createItemKey(description),
      kindId: description.kindId,
      title: episode.title,
      sourceName: description.sourceName,
      pictureUrl: description.pictureUrl,
      publishedAt: episode.publishedAt,
      lengthSeconds: episode.lengthSeconds,
      estimatedSoundSizeBytes: estimateSoundSizeBytes(
        episode,
        description.kindId,
        getSoundQuality(soundQualityId),
      ),
      videoQualities: description.videoQualities,
    };
  }

  /** Queues a link's item for downloading as an MP3 file tagged with the given album. */
  async downloadSound(link: string, albumName: string): Promise<void> {
    const tidyAlbumName = albumName.trim();
    if (tidyAlbumName === "") {
      throw new PlainFailure("Give the album a name first.");
    }
    const description = await this.getDescription(link);
    this.dependencies.queueSoundDownloads([
      {
        episodeKey: createItemKey(description),
        channelId: null,
        kindId: description.kindId,
        episode: description.episode,
        albumName: tidyAlbumName,
        isDatePutBeforeTitle: false,
        pictureUrl: description.pictureUrl,
      },
    ]);
  }

  /** Queues a link's item for saving as a video file, in the one of its qualities with the given id. */
  async downloadVideo(link: string, videoQualityId: string): Promise<void> {
    const description = await this.getDescription(link);
    const quality = description.videoQualities.find((candidate) => candidate.id === videoQualityId);
    if (!quality) {
      throw new PlainFailure("This video quality is not one of the video's.");
    }
    this.dependencies.queueVideoDownload({
      episodeKey: createItemKey(description),
      kindId: description.kindId,
      episode: description.episode,
      quality,
    });
  }

  /** Gives up the requests in progress (when the app quits). */
  stop(): void {
    this.stopController.abort();
  }

  /** Returns what a link's item was described as; one no longer kept is described again. */
  private async getDescription(link: string): Promise<LinkedItemDescription> {
    const recognizedLink = this.recognizeItemLink(link);
    return this.descriptionsByLink.get(recognizedLink.link) ?? this.describeAndKeep(recognizedLink);
  }

  private recognizeItemLink(link: string): RecognizedLink {
    const recognizedLink = this.dependencies.sourceKinds.recognize(link);
    if (!recognizedLink?.isOfOneItem) {
      throw new PlainFailure(NOT_ONE_ITEM_REASON);
    }
    return recognizedLink;
  }

  private async describeAndKeep(recognizedLink: RecognizedLink): Promise<LinkedItemDescription> {
    const description = await this.dependencies.sourceKinds
      .get(recognizedLink.kindId)
      .describeItem(recognizedLink, this.stopController.signal);
    // Put last also when it was kept before, so the oldest one is the one that leaves
    this.descriptionsByLink.delete(recognizedLink.link);
    this.descriptionsByLink.set(recognizedLink.link, description);
    const [oldestLink] = this.descriptionsByLink.keys();
    if (this.descriptionsByLink.size > KEPT_ITEM_COUNT && oldestLink !== undefined) {
      this.descriptionsByLink.delete(oldestLink);
    }
    return description;
  }
}

/** Returns the key an item is known by: the same as an episode's of its kind of source. */
function createItemKey(description: LinkedItemDescription): string {
  return createEpisodeKey(SOURCE_KINDS[description.kindId].episodeFamily, description.episode.id);
}
