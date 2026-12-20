import type { Outcome } from "@shared/ipc/outcome";
import type { LinkedItem } from "@shared/single-link/linked-item";
import { getPreloadApi } from "./preload-api-access";

/** Finds the one episode or video a pasted link is of; fails with a plain reason when it can't. */
export function describeLink(link: string): Promise<Outcome<LinkedItem>> {
  return getPreloadApi().singleLink.describeLink(link);
}

/** Queues a described item for downloading as an MP3 file tagged with the given album. */
export function downloadLinkedSound(link: string, albumName: string): Promise<Outcome<void>> {
  return getPreloadApi().singleLink.downloadSound(link, albumName);
}

/** Queues a described item for saving as a video file in one of its qualities. */
export function downloadLinkedVideo(link: string, videoQualityId: string): Promise<Outcome<void>> {
  return getPreloadApi().singleLink.downloadVideo(link, videoQualityId);
}
