import { UNKNOWN_MP3_LIBRARY_STATUS } from "@shared/mp3-library/mp3-library";
import { subscribeToMp3LibraryStatus } from "@/platform/mp3-library";
import { createFollowedStatus } from "@/state/followed-status";

const followedMp3LibraryStatus = createFollowedStatus(
  subscribeToMp3LibraryStatus,
  UNKNOWN_MP3_LIBRARY_STATUS,
);

/**
 * Returns the MP3 library's status, or the part of it that `select` picks, kept up to date with the main
 * process; the component redraws when what it returns changes. Until the MP3 library was looked for, the
 * status says so (`isKnown`).
 */
export const useMp3LibraryStatus = followedMp3LibraryStatus.useStatus;

/** Returns the MP3 library's latest status, outside a component's drawing (e.g. when a reading starts). */
export const getMp3LibraryStatus = followedMp3LibraryStatus.getStatus;
