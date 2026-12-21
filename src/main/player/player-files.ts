import type { Dirent } from "node:fs";
import { readdir, rm, rmdir, stat } from "node:fs/promises";
import { dirname, extname, join, relative } from "node:path";
import type { PlayerAlbum, PlayerFile } from "@shared/player/player";
import type { PlayerOrganizingSettings } from "@shared/player/player-settings";
import { runLimited } from "../async/run-limited";
import { describePlayerFile, groupFilesByAlbum } from "./player-albums";
import { PLAYER_MARKER_FILE_NAME } from "./player-marker";
import { isBelowFolder, resolveInsideFolder } from "./player-paths";
import type { SoundTagReader } from "./sound-tag-reader";

/** How the player's files are read: their tags, and the settings that say what Organize would change. */
export interface PlayerFileReading {
  tagReader: SoundTagReader;
  organizingSettings: PlayerOrganizingSettings;
}

/** The kinds of sound file players take, by extension: what the Player screen lists. */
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
 * Lists what is in the player's folder, by album, as the player groups it: each sound file below the
 * folder by its album tag, or without one by the folder it lies in. Other files (the player's own
 * libraries, the app's marker file, pictures) and hidden ones are left out.
 */
export async function listPlayerAlbums(
  playerFolderPath: string,
  reading: PlayerFileReading,
): Promise<PlayerAlbum[]> {
  return groupFilesByAlbum(await listPlayerFiles(playerFolderPath, reading));
}

/** Lists every sound file below the player's folder, with its tags and what Organize would change. */
export async function listPlayerFiles(
  playerFolderPath: string,
  reading: PlayerFileReading,
): Promise<PlayerFile[]> {
  const fileEntries = await listSoundFileEntries(playerFolderPath);
  const files: PlayerFile[] = [];
  await runLimited(fileEntries, CONCURRENT_TAG_READS, async (entry) => {
    const file = await readPlayerFile(entry, playerFolderPath, reading);
    if (file !== null) {
      files.push(file);
    }
  });
  return files;
}

/** Finds the sound files in a folder and every folder below it, leaving out hidden ones. */
async function listSoundFileEntries(folderPath: string): Promise<Dirent[]> {
  let entries: Dirent[];
  try {
    entries = await readdir(folderPath, { withFileTypes: true });
  } catch {
    // A folder that can't be read (e.g. one of Windows' own) shows no files
    return [];
  }
  const soundFiles = entries.filter(isListedSoundFile);
  const folders = entries.filter(
    (entry) => entry.isDirectory() && !SKIPPED_FOLDER_PATTERN.test(entry.name),
  );
  const filesBelow = await Promise.all(
    folders.map((folder) => listSoundFileEntries(join(folderPath, folder.name))),
  );
  return [...soundFiles, ...filesBelow.flat()];
}

function isListedSoundFile(entry: Dirent): boolean {
  return (
    entry.isFile() &&
    !entry.name.startsWith(".") &&
    entry.name !== PLAYER_MARKER_FILE_NAME &&
    SOUND_FILE_EXTENSIONS.has(extname(entry.name).toLowerCase())
  );
}

/** Reads one file's size and tags; null when it is gone meanwhile. */
async function readPlayerFile(
  entry: Dirent,
  playerFolderPath: string,
  reading: PlayerFileReading,
): Promise<PlayerFile | null> {
  const filePath = join(entry.parentPath, entry.name);
  const fileStatus = await stat(filePath).catch(() => null);
  if (fileStatus === null) {
    return null;
  }
  const tags = await reading.tagReader.readTags({
    path: filePath,
    sizeBytes: fileStatus.size,
    modifiedAtMilliseconds: Math.round(fileStatus.mtimeMs),
  });
  return describePlayerFile(
    { relativePath: relative(playerFolderPath, filePath), sizeBytes: fileStatus.size, ...tags },
    reading.organizingSettings,
  );
}
/**
 * Deletes files from the player's folder, named by their paths below it; a folder below it that is left
 * empty is removed too. Returns how many of the files couldn't be deleted (a file that is gone already
 * counts as deleted). Fails before deleting anything when a path leads out of the player's folder, or
 * names the app's marker file.
 */
export async function deletePlayerFiles(
  playerFolderPath: string,
  relativePaths: readonly string[],
): Promise<number> {
  const filePaths = relativePaths.map((relativePath) =>
    requireDeletablePath(playerFolderPath, relativePath),
  );
  let notDeletedCount = 0;
  for (const filePath of filePaths) {
    try {
      // `force`: no failure for a file that is gone already (e.g. deleted on the player meanwhile)
      await rm(filePath, { force: true });
      await removeEmptyFoldersAbove(filePath, playerFolderPath);
    } catch (error) {
      notDeletedCount++;
      console.warn(`"${filePath}" could not be deleted from the player.`, error);
    }
  }
  return notDeletedCount;
}

/** Returns the full path a request names for deletion; throws when it must not be deleted. */
function requireDeletablePath(playerFolderPath: string, relativePath: string): string {
  const filePath = resolveInsideFolder(playerFolderPath, relativePath);
  const markerFilePath = join(playerFolderPath, PLAYER_MARKER_FILE_NAME);
  // Windows takes file names in any case
  if (filePath === null || filePath.toLowerCase() === markerFilePath.toLowerCase()) {
    throw new RangeError(`"${relativePath}" is not a file of the player's folder to delete.`);
  }
  return filePath;
}

/**
 * Removes the folders a deleted or moved file was in that are empty now, up to the player's folder (which
 * stays).
 */
export async function removeEmptyFoldersAbove(
  filePath: string,
  playerFolderPath: string,
): Promise<void> {
  let folderPath = dirname(filePath);
  while (isBelowFolder(playerFolderPath, folderPath)) {
    try {
      await rmdir(folderPath);
    } catch {
      // Not empty (or not removable): it and the folders above it stay
      return;
    }
    folderPath = dirname(folderPath);
  }
}
