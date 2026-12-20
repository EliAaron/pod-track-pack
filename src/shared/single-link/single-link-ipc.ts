import type { Outcome } from "@shared/ipc/outcome";
import type { LinkedItem } from "./linked-item";

/** IPC channel names of the single link feature. */
export const SINGLE_LINK_CHANNELS = {
  describeLink: "single-link:describe-link",
  downloadSound: "single-link:download-sound",
  downloadVideo: "single-link:download-video",
} as const;

/**
 * API of the single link feature, exposed to the renderer by the preload script. Every request fails
 * with a plain reason the user can read.
 */
export interface SingleLinkApi {
  /** Finds the one episode or video a pasted link is of. */
  describeLink(link: string): Promise<Outcome<LinkedItem>>;

  /**
   * Queues a described item (named by `LinkedItem.link`) for downloading as an MP3 file tagged with the
   * given album.
   */
  downloadSound(link: string, albumName: string): Promise<Outcome<void>>;

  /**
   * Queues a described item (named by `LinkedItem.link`) for saving as a video file, in one of its
   * `LinkedItem.videoQualities` (named by the quality's id).
   */
  downloadVideo(link: string, videoQualityId: string): Promise<Outcome<void>>;
}
