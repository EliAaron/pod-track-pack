import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";

/**
 * Returns true while files can be sent to the MP3 library by hand: it is connected, and nothing else is
 * done with its files (a sending, an organizing, or a copying between it and another library).
 */
export function canSendToMp3Library({
  presence,
  sending,
  organizing,
  transfer,
}: Pick<Mp3LibraryStatus, "presence" | "sending" | "organizing" | "transfer">): boolean {
  return presence === "connected" && sending === null && organizing === null && transfer === null;
}
