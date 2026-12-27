import { rm } from "node:fs/promises";
import { join } from "node:path";
import { findLibraryFiles } from "./library-file-search";
import { removeEmptyFoldersAbove } from "./mp3-library-files";

/**
 * What the name of a file ends with while the app writes it in an MP3 library, after the finished file's own
 * name. No list of sound files shows such a file, and no other program names its files so.
 */
export const UNFINISHED_FILE_SUFFIXES = {
  /** A file that is copied into the library. */
  copy: ".copying",
  /** A file's changed copy, as its tags are organized. */
  changedCopy: ".organizing",
} as const;

/**
 * Removes the unfinished files that work which was cut off left in an MP3 library's folder (it was unplugged,
 * or the app was closed, in the middle of a file), and the folders this leaves empty. No work may be under
 * way in the library. Never fails: what can't be removed stays.
 */
export async function removeUnfinishedFiles(mp3LibraryFolderPath: string): Promise<void> {
  const { fileEntries } = await findLibraryFiles(mp3LibraryFolderPath, ({ name }) =>
    Object.values(UNFINISHED_FILE_SUFFIXES).some((suffix) => name.endsWith(suffix)),
  );
  for (const { parentPath, name } of fileEntries) {
    const filePath = join(parentPath, name);
    await rm(filePath, { force: true }).catch((error: unknown) =>
      console.warn(`The unfinished file "${filePath}" could not be removed.`, error),
    );
    await removeEmptyFoldersAbove(filePath, mp3LibraryFolderPath);
  }
}
