import { getSoundQuality, type DownloadSettings } from "@shared/downloads/download-settings";
import { createEpisodeKey } from "@shared/episodes/episode";
import { estimateSoundSizeBytes } from "@shared/episodes/size-estimate";
import type { LinkTarget } from "@shared/single-link/link-target";
import type { LinkedFile } from "@shared/single-link/linked-file";
import type { LinkedItem, Mp3FileTags } from "@shared/single-link/linked-item";
import { SOURCE_KINDS, type SourceKindId } from "@shared/sources/source-kinds";
import type { DownloadRequest } from "../downloads/download-request";
import type { SoundDownloadRequest } from "../downloads/sound-download-request";
import { PlainFailure } from "../failures/plain-failure";
import type {
  LinkedItemDescription,
  RecognizedLink,
  SourceKindLookup,
} from "../sources/source-kind";
import { LatestDescriptions } from "./latest-descriptions";
import { describeLinkedFile } from "./linked-file-lookup";

/** The kind that takes every web address the others don't know, so such a link may lead to anything. */
const ANY_ADDRESS_KIND_ID: SourceKindId = "podcastFeed";

const NOT_A_LINK_REASON =
  "This is not a web link. Paste the link of an episode, a video, or a file.";

const NOT_ONE_ITEM_REASON =
  "This link is of a whole show, channel, or playlist. Add it on the Channels screen, or paste the link " +
  "of one episode or video.";

/** What the single link feature works with. */
interface SingleLinkDependencies {
  sourceKinds: SourceKindLookup;
  /** The download settings as they are when asked. */
  getDownloadSettings: () => DownloadSettings;
  downloadQueue: { add(requests: readonly DownloadRequest[]): void };
}

/**
 * Downloads what one pasted link leads to, without a channel. One episode or video is described through its
 * kind of source, then queued as an MP3 file for the MP3 library, as an MP3 file of its own, as its
 * source's own sound, or as a video file. A link no kind knows is described as a file, which is queued as
 * it is. Every request fails with a `PlainFailure` whose reason the user can read.
 */
export class SingleLink {
  private readonly stopController = new AbortController();
  private readonly itemDescriptions: LatestDescriptions<LinkedItemDescription>;
  private readonly fileDescriptions: LatestDescriptions<LinkedFile>;

  constructor(private readonly dependencies: SingleLinkDependencies) {
    const { signal } = this.stopController;
    this.itemDescriptions = new LatestDescriptions((link) =>
      dependencies.sourceKinds.get(link.kindId).describeItem(link, signal),
    );
    this.fileDescriptions = new LatestDescriptions(({ link }) => describeLinkedFile(link, signal));
  }

  /** Finds what a pasted link leads to: one episode or video, or a file. */
  async describe(link: string): Promise<LinkTarget> {
    const recognizedLink = this.recognizeLink(link);
    if (recognizedLink.kindId === ANY_ADDRESS_KIND_ID) {
      return { kind: "file", file: await this.fileDescriptions.describe(recognizedLink) };
    }
    const description = await this.itemDescriptions.describe(recognizedLink);
    return { kind: "item", item: this.createLinkedItem(recognizedLink.link, description) };
  }

  /**
   * Queues a link's item for downloading as an MP3 file for the MP3 libraries, tagged with the album.
   *
   * @param chosenLibraryIds The libraries it goes to, by their ids; null where the album's channel decides.
   */
  async downloadSound(
    link: string,
    albumName: string,
    chosenLibraryIds: string[] | null,
  ): Promise<void> {
    const tidyAlbumName = albumName.trim();
    if (tidyAlbumName === "") {
      throw new PlainFailure("Enter an album name.");
    }
    const description = await this.getItemDescription(link);
    this.queue({
      kind: "sound",
      sound: createSoundRequest(description, {
        albumName: tidyAlbumName,
        chosenLibraryIds,
        ownFileTags: null,
      }),
    });
  }

  /** Queues a link's item for downloading as an MP3 file of its own, tagged as the user gave the tags. */
  async downloadMp3File(link: string, tags: Mp3FileTags): Promise<void> {
    const tidyTags = { ...tags, title: tags.title.trim() };
    if (tidyTags.title === "") {
      throw new PlainFailure("Enter a title. It is also the file name.");
    }
    const description = await this.getItemDescription(link);
    this.queue({
      kind: "sound",
      sound: createSoundRequest(description, {
        albumName: tidyTags.album,
        chosenLibraryIds: null,
        ownFileTags: tidyTags,
      }),
    });
  }

  /** Queues a link's item for saving as its source has its sound, in the stream with the given id. */
  async downloadOriginalAudio(link: string, audioFormatId: string): Promise<void> {
    const description = await this.getItemDescription(link);
    const audioFormat = description.audioFormats.find((format) => format.id === audioFormatId);
    if (!audioFormat) {
      throw new PlainFailure("This sound is not one of the item's.");
    }
    this.queue({
      kind: "originalAudio",
      originalAudio: {
        episodeKey: createItemKey(description),
        kindId: description.kindId,
        episode: description.episode,
        audioFormat,
      },
    });
  }

  /** Queues a link's item for saving as a video file, in the one of its qualities with the given id. */
  async downloadVideo(link: string, videoQualityId: string): Promise<void> {
    const description = await this.getItemDescription(link);
    const quality = description.videoQualities.find((candidate) => candidate.id === videoQualityId);
    if (!quality) {
      throw new PlainFailure("This video quality is not one of the video's.");
    }
    this.queue({
      kind: "video",
      video: {
        episodeKey: createItemKey(description),
        kindId: description.kindId,
        episode: description.episode,
        quality,
      },
    });
  }

  /** Queues a link's file for saving as it is. */
  async downloadFile(link: string): Promise<void> {
    const file = await this.fileDescriptions.get(this.recognizeLink(link));
    this.queue({ kind: "linkedFile", linkedFile: file });
  }

  /** Gives up the requests in progress (when the app quits). */
  stop(): void {
    this.stopController.abort();
  }

  private queue(request: DownloadRequest): void {
    this.dependencies.downloadQueue.add([request]);
  }

  /** Returns what a link's item was described as. */
  private getItemDescription(link: string): Promise<LinkedItemDescription> {
    return this.itemDescriptions.get(this.recognizeLink(link));
  }

  /** Recognizes a pasted link; fails plainly for what is no link, or is of a whole show or channel. */
  private recognizeLink(link: string): RecognizedLink {
    const recognizedLink = this.dependencies.sourceKinds.recognize(link);
    if (recognizedLink === null) {
      throw new PlainFailure(NOT_A_LINK_REASON);
    }
    if (!recognizedLink.isOfOneItem && recognizedLink.kindId !== ANY_ADDRESS_KIND_ID) {
      throw new PlainFailure(NOT_ONE_ITEM_REASON);
    }
    return recognizedLink;
  }

  /** Returns an item as the Single link screen shows it. */
  private createLinkedItem(link: string, description: LinkedItemDescription): LinkedItem {
    const { soundQualityId } = this.dependencies.getDownloadSettings();
    const { episode } = description;
    return {
      link,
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
      audioFormats: description.audioFormats,
    };
  }
}

/** Returns the key an item is known by: the same as an episode's of its kind of source. */
function createItemKey(description: LinkedItemDescription): string {
  return createEpisodeKey(SOURCE_KINDS[description.kindId].episodeFamily, description.episode.id);
}

/** Returns the request of an item's download as an MP3 file, for the MP3 library or of its own. */
function createSoundRequest(
  description: LinkedItemDescription,
  file: Pick<SoundDownloadRequest, "albumName" | "chosenLibraryIds" | "ownFileTags">,
): SoundDownloadRequest {
  return {
    episodeKey: createItemKey(description),
    channelId: null,
    kindId: description.kindId,
    episode: description.episode,
    pictureUrl: description.pictureUrl,
    ...file,
  };
}
