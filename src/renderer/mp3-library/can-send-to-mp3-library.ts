import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";

/**
 * Returns true while files can be sent to the MP3 library by hand: it is connected, and neither a sending
 * nor an organizing runs.
 */
export function canSendToMp3Library(
  status: Pick<Mp3LibraryStatus, "folderPath" | "sending" | "organizing">,
): boolean {
  return status.folderPath !== null && status.sending === null && status.organizing === null;
}
