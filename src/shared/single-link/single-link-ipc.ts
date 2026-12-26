import type { Outcome } from "@shared/ipc/outcome";
import type { LinkTarget } from "./link-target";
import type { Mp3FileTags } from "./linked-item";

/** IPC channel names of the single link feature. */
export const SINGLE_LINK_CHANNELS = {
  describeLink: "single-link:describe-link",
  downloadSound: "single-link:download-sound",
  downloadMp3File: "single-link:download-mp3-file",
  downloadOriginalAudio: "single-link:download-original-audio",
  downloadVideo: "single-link:download-video",
  downloadFile: "single-link:download-file",
} as const;

/**
 * API of the single link feature, exposed to the renderer by the preload script. Every request fails
 * with a plain reason the user can read.
 */
export interface SingleLinkApi {
  /** Finds what a pasted link leads to: one episode or video, or a file. */
  describeLink(link: string): Promise<Outcome<LinkTarget>>;

  /**
   * Queues a described item (named by `LinkedItem.link`) for downloading as an MP3 file for the MP3
   * libraries, tagged with the given album.
   *
   * @param chosenLibraryIds The libraries it goes to, by their ids; null where the album's channel decides.
   */
  downloadSound(
    link: string,
    albumName: string,
    chosenLibraryIds: string[] | null,
  ): Promise<Outcome<void>>;

  /**
   * Queues a described item for saving as an MP3 file of its own with the given tags, in the audio
   * folder (not sent to the MP3 library).
   */
  downloadMp3File(link: string, tags: Mp3FileTags): Promise<Outcome<void>>;

  /**
   * Queues a described item for saving its source's own sound stream as it is, in one of its
   * `LinkedItem.audioFormats` (named by the format's id), in the audio folder.
   */
  downloadOriginalAudio(link: string, audioFormatId: string): Promise<Outcome<void>>;

  /**
   * Queues a described item (named by `LinkedItem.link`) for saving as a video file, in one of its
   * `LinkedItem.videoQualities` (named by the quality's id).
   */
  downloadVideo(link: string, videoQualityId: string): Promise<Outcome<void>>;

  /** Queues a described file (named by `LinkedFile.link`) for saving as it is, in the files folder. */
  downloadFile(link: string): Promise<Outcome<void>>;
}
