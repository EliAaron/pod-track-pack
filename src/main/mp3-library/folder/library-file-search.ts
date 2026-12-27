import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

/**
 * The folders not looked into: hidden ones (by the usual leading dot, or "$" of Windows' own) and the one
 * Windows keeps on every drive.
 */
const SKIPPED_FOLDER_PATTERN = /^(?:[.$]|system volume information$)/i;

/** What a search in an MP3 library's folder found. */
interface FoundLibraryFiles {
  fileEntries: Dirent[];
  /** False when a folder in it couldn't be read: files that are there may be missing. */
  isWhole: boolean;
}

/**
 * Finds files in an MP3 library's folder and every folder below it, leaving out hidden folders. A folder
 * that can't be read shows no files.
 *
 * @param isWanted Returns true for the files to find.
 */
export async function findLibraryFiles(
  folderPath: string,
  isWanted: (entry: Dirent) => boolean,
): Promise<FoundLibraryFiles> {
  let entries: Dirent[];
  try {
    entries = await readdir(folderPath, { withFileTypes: true });
  } catch (error) {
    console.warn(`"${folderPath}" could not be read.`, error);
    return { fileEntries: [], isWhole: false };
  }
  const folders = entries.filter(
    (entry) => entry.isDirectory() && !SKIPPED_FOLDER_PATTERN.test(entry.name),
  );
  const foundBelow = await Promise.all(
    folders.map((folder) => findLibraryFiles(join(folderPath, folder.name), isWanted)),
  );
  return {
    fileEntries: [
      ...entries.filter((entry) => entry.isFile() && isWanted(entry)),
      ...foundBelow.flatMap((found) => found.fileEntries),
    ],
    isWhole: foundBelow.every((found) => found.isWhole),
  };
}
