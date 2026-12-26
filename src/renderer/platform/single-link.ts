import type { Outcome } from "@shared/ipc/outcome";
import type { LinkTarget } from "@shared/single-link/link-target";
import type { Mp3FileTags } from "@shared/single-link/linked-item";
import { getPreloadApi } from "./preload-api-access";

/**
 * Finds what a pasted link leads to: one episode or video, or a file. Fails with a plain reason when it
 * leads to neither, or can't be looked up.
 */
export function describeLink(link: string): Promise<Outcome<LinkTarget>> {
  return getPreloadApi().singleLink.describeLink(link);
}

/**
 * Queues a described item for downloading as an MP3 file for the MP3 libraries, tagged with the album.
 *
 * @param chosenLibraryIds The libraries it goes to, by their ids; null where the album's channel decides.
 */
export function downloadLinkedSound(
  link: string,
  albumName: string,
  chosenLibraryIds: string[] | null,
): Promise<Outcome<void>> {
  return getPreloadApi().singleLink.downloadSound(link, albumName, chosenLibraryIds);
}

/** Queues a described item for saving as an MP3 file of its own, with the given tags. */
export function downloadLinkedMp3File(link: string, tags: Mp3FileTags): Promise<Outcome<void>> {
  return getPreloadApi().singleLink.downloadMp3File(link, tags);
}

/** Queues a described item for saving its source's own sound, in one of its audio formats. */
export function downloadLinkedOriginalAudio(
  link: string,
  audioFormatId: string,
): Promise<Outcome<void>> {
  return getPreloadApi().singleLink.downloadOriginalAudio(link, audioFormatId);
}

/** Queues a described item for saving as a video file in one of its qualities. */
export function downloadLinkedVideo(link: string, videoQualityId: string): Promise<Outcome<void>> {
  return getPreloadApi().singleLink.downloadVideo(link, videoQualityId);
}

/** Queues a described file for saving as it is. */
export function downloadLinkedFile(link: string): Promise<Outcome<void>> {
  return getPreloadApi().singleLink.downloadFile(link);
}
