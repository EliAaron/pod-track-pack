import type { Dirent, Stats } from "node:fs";
import { readdir, rm, rmdir, stat } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";
import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import { runLimited } from "../async/run-limited";
import { isBelowFolder } from "../files/folder-relations";
import { NO_SOUND_FILE_TAGS, type SoundTagReader } from "../sound-files/sound-tag-reader";
import { describeMp3LibraryFile } from "./found-sound-file";
import { MP3_LIBRARY_MARKER_FILE_NAME } from "./mp3-library-marker";
import { resolveInsideFolder } from "./mp3-library-paths";

/** How an MP3 library's files are read: their tags, and the settings that say what Organize would change. */
export interface Mp3LibraryFileReading {
  tagReader: SoundTagReader;
  organizingSettings: Mp3LibraryOrganizingSettings;
}

/** What a reading of an MP3 library's folder found. */
interface Mp3LibraryFileListing {
  files: Mp3LibraryFile[];
  /**
   * False when a folder or a file in it couldn't be read: files that are there may be missing, or count in
   * another album.
   */
  isWhole: boolean;
}

/** What the reading of one file found. */
interface FileReading {
  /** Null when the file is gone meanwhile, or can't be read. */
  file: Mp3LibraryFile | null;
  /** False when it couldn't be read. */
  isWhole: boolean;
}

/** The kinds of sound file players take, by extension: what the MP3 library screen lists. */
const SOUND_FILE_EXTENSIONS: ReadonlySet<string> = new Set([
  ".mp3",
  ".m4a",
  ".m4b",
  ".aac",
  ".wma",
  ".wav",
  ".flac",
  ".ogg",
  ".oga",
  ".opus",
]);

/** How many files' tags are read at the same time. */
const CONCURRENT_TAG_READS = 8;

/**
 * The folders not looked into: hidden ones (by the usual leading dot, or "$" of Windows' own) and the one
 * Windows keeps on every drive.
 */
const SKIPPED_FOLDER_PATTERN = /^(?:[.$]|system volume information$)/i;

/**
 * Lists every sound file below an MP3 library's folder, with its tags and what Organize would change.
 * Other files (a player's own libraries, the app's marker file, pictures) and hidden ones are left out.
 */
export async function listMp3LibraryFiles(
  mp3LibraryFolderPath: string,
  reading: Mp3LibraryFileReading,
): Promise<Mp3LibraryFileListing> {
  const { fileEntries, isWhole } = await listSoundFileEntries(mp3LibraryFolderPath);
  const fileReadings: FileReading[] = [];
  await runLimited(fileEntries, CONCURRENT_TAG_READS, async (entry) => {
    fileReadings.push(await readMp3LibraryFile(entry, mp3LibraryFolderPath, reading));
  });
  return {
    files: fileReadings.flatMap(({ file }) => (file === null ? [] : [file])),
    isWhole: isWhole && fileReadings.every((fileReading) => fileReading.isWhole),
  };
}

/**
 * Finds the sound files in a folder and every folder below it, leaving out hidden ones. A folder that
 * can't be read shows no files, and the listing isn't whole then.
 */
async function listSoundFileEntries(
  folderPath: string,
): Promise<{ fileEntries: Dirent[]; isWhole: boolean }> {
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
  const listingsBelow = await Promise.all(
    folders.map((folder) => listSoundFileEntries(join(folderPath, folder.name))),
  );
  return {
    fileEntries: [
      ...entries.filter(isListedSoundFile),
      ...listingsBelow.flatMap((listing) => listing.fileEntries),
    ],
    isWhole: listingsBelow.every((listing) => listing.isWhole),
  };
}

function isListedSoundFile(entry: Dirent): boolean {
  return (
    entry.isFile() &&
    !entry.name.startsWith(".") &&
    entry.name !== MP3_LIBRARY_MARKER_FILE_NAME &&
    SOUND_FILE_EXTENSIONS.has(extname(entry.name).toLowerCase())
  );
}

/** Reads one file's size and tags. */
async function readMp3LibraryFile(
  entry: Dirent,
  mp3LibraryFolderPath: string,
  reading: Mp3LibraryFileReading,
): Promise<FileReading> {
  const filePath = join(entry.parentPath, entry.name);
  let fileStatus: Stats;
  try {
    fileStatus = await stat(filePath);
  } catch (error) {
    const isGone = (error as NodeJS.ErrnoException).code === "ENOENT";
    return { file: null, isWhole: isGone };
  }
  const tags = await reading.tagReader.readTags({
    path: filePath,
    sizeBytes: fileStatus.size,
    modifiedAtMilliseconds: Math.round(fileStatus.mtimeMs),
  });
  const file = describeMp3LibraryFile(
    {
      relativePath: relative(mp3LibraryFolderPath, filePath),
      sizeBytes: fileStatus.size,
      ...(tags ?? NO_SOUND_FILE_TAGS),
    },
    reading.organizingSettings,
  );
  return { file, isWhole: tags !== null };
}

/**
 * Deletes files from the MP3 library's folder, named by their paths below it; a folder below it that is left
 * empty is removed too. Returns how many of the files couldn't be deleted (a file that is gone already
 * counts as deleted). Fails before deleting anything when a path leads out of the MP3 library's folder, or
 * names the app's marker file.
 */
export async function deleteMp3LibraryFiles(
  mp3LibraryFolderPath: string,
  relativePaths: readonly string[],
): Promise<number> {
  const filePaths = relativePaths.map((relativePath) =>
    requireDeletablePath(mp3LibraryFolderPath, relativePath),
  );
  let notDeletedCount = 0;
  for (const filePath of filePaths) {
    try {
      // `force`: no failure for a file that is gone already (e.g. deleted in the MP3 library meanwhile)
      await rm(filePath, { force: true });
      await removeEmptyFoldersAbove(filePath, mp3LibraryFolderPath);
    } catch (error) {
      notDeletedCount++;
      console.warn(`"${filePath}" could not be deleted from the MP3 library.`, error);
    }
  }
  return notDeletedCount;
}

/** Returns the full path a request names for deletion; throws when it must not be deleted. */
function requireDeletablePath(mp3LibraryFolderPath: string, relativePath: string): string {
  const filePath = resolveInsideFolder(mp3LibraryFolderPath, relativePath);
  const markerFilePath = join(mp3LibraryFolderPath, MP3_LIBRARY_MARKER_FILE_NAME);
  // Windows takes file names in any case
  if (filePath === null || filePath.toLowerCase() === markerFilePath.toLowerCase()) {
    throw new RangeError(`"${relativePath}" is not a file of the MP3 library's folder to delete.`);
  }
  return filePath;
}

/**
 * Removes the folders a deleted or moved file was in that are empty now, up to the MP3 library's folder (which
 * stays).
 */
export async function removeEmptyFoldersAbove(
  filePath: string,
  mp3LibraryFolderPath: string,
): Promise<void> {
  let folderPath = dirname(filePath);
  while (isBelowFolder(mp3LibraryFolderPath, folderPath)) {
    try {
      await rmdir(folderPath);
    } catch {
      // Not empty (or not removable): it and the folders above it stay
      return;
    }
    folderPath = dirname(folderPath);
  }
}
