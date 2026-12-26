import type { CopyingFile, Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";

/** Returns the file that is copied into an MP3 library now, to be sent or from another library; null for none. */
export function findFileCopiedIn({ id, sending, transfer }: Mp3LibraryStatus): CopyingFile | null {
  return sending?.currentFile ?? (transfer?.targetLibraryId === id ? transfer.currentFile : null);
}

/** Returns the file that is copied from an MP3 library to another one now; null for none. */
export function findFileCopiedOut({ id, transfer }: Mp3LibraryStatus): CopyingFile | null {
  return transfer?.sourceLibraryId === id ? transfer.currentFile : null;
}

/**
 * Returns the files that the last copying into any MP3 library took from the given one, by their paths
 * below its folder.
 */
export function listPathsCopiedOut(
  libraries: readonly Mp3LibraryStatus[],
  libraryId: string,
): string[] {
  return libraries.flatMap(({ arrivedFiles }) =>
    arrivedFiles
      .filter((file) => file.sourceLibraryId === libraryId)
      .map((file) => file.sourceRelativePath),
  );
}
