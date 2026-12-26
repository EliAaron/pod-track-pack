// How the pages write an MP3 library's standing in a few words.

import type { Mp3LibraryStatus, WaitingFiles } from "@shared/mp3-library/mp3-library";
import { formatCount, formatSize } from "@/format/formats";

/** How an MP3 library stands: no folder chosen for it yet, not connected, or connected. */
type Mp3LibraryPresence = "notChosen" | "disconnected" | "connected";

/** Returns how an MP3 library stands. */
export function findPresence(
  status: Pick<Mp3LibraryStatus, "chosenPathBelowDrive" | "folderPath">,
): Mp3LibraryPresence {
  if (status.chosenPathBelowDrive === null) {
    return "notChosen";
  }
  return status.folderPath === null ? "disconnected" : "connected";
}

/** Writes how many files wait and how much they take, e.g. "3 files to send · 210 MB". */
export function describeWaitingFiles({ count, sizeBytes }: WaitingFiles): string {
  return count === 0
    ? "No files to send"
    : `${formatCount(count, "file")} to send · ${formatSize(sizeBytes)}`;
}

/** Writes how much room is missing for the files to send, e.g. "Not enough free space: 120 MB over". */
export function describeMissingRoom(missingBytes: number): string {
  return `Not enough free space: ${formatSize(missingBytes)} over`;
}

/**
 * Writes how one of several MP3 libraries stands, what waits for it, and how much room is missing for that
 * (0 for none), a line each.
 */
export function describeLibrary(status: Mp3LibraryStatus, missingBytes: number): string {
  const lines = [describePresence(status), describeWaitingFiles(status.waitingFiles)];
  return (missingBytes > 0 ? [...lines, describeMissingRoom(missingBytes)] : lines).join("\n");
}

function describePresence(status: Mp3LibraryStatus): string {
  switch (findPresence(status)) {
    case "notChosen":
      return "No folder selected";
    case "disconnected":
      return "Not connected";
    case "connected":
      return status.freeBytes === null
        ? "Connected"
        : `Connected · ${formatSize(status.freeBytes)} free`;
  }
}
