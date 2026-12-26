import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";

/** Another MP3 library, as far as the files that wait for it. */
type OtherLibrary = Pick<Mp3LibraryStatus, "name" | "waitingFiles">;

/**
 * Writes what becomes of files that are deleted from an MP3 library's To send: a file that another library
 * waits for stays on the computer for it, any other goes to the Recycle Bin.
 *
 * @param files The files, named by their paths below the waiting folder.
 * @param otherLibraries The other MP3 libraries.
 */
export function describeWaitingFilesDeletion(
  files: readonly { relativePath: string }[],
  otherLibraries: readonly OtherLibrary[],
): string {
  const receivers = otherLibraries.filter((library) => findWaitingFiles(files, library).length > 0);
  const receivedPaths = new Set(
    receivers
      .flatMap((library) => findWaitingFiles(files, library))
      .map((file) => file.relativePath),
  );
  if (receivedPaths.size === 0) {
    return "Moved to the Recycle Bin without being sent.";
  }
  const names = joinNames(receivers.map((library) => isolateDirection(library.name)));
  const recycledCount = files.length - receivedPaths.size;
  if (recycledCount === 0) {
    const verb = receivers.length === 1 ? "gets" : "get";
    return `Removed from this list only. ${names} still ${verb} ${files.length === 1 ? "it" : "them"}.`;
  }
  return (
    `${receivedPaths.size} of them still ${receivedPaths.size === 1 ? "goes" : "go"} to ${names}. ` +
    `${recycledCount === 1 ? "The other is" : "The others are"} moved to the Recycle Bin without being sent.`
  );
}

/** Returns the ones of the files that wait for a library. */
function findWaitingFiles<TFile extends { relativePath: string }>(
  files: readonly TFile[],
  { waitingFiles }: OtherLibrary,
): TFile[] {
  const waitingPaths = new Set(
    waitingFiles.albums.flatMap((album) => album.files.map((file) => file.relativePath)),
  );
  return files.filter((file) => waitingPaths.has(file.relativePath));
}

/** Writes names as a list, e.g. "A", "A and B", "A, B and C". */
function joinNames(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
