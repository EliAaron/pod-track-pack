import type { Dirent } from "node:fs";
import { readdir, rm, rmdir, stat } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import type { PlayerAlbum, PlayerFile } from "@shared/player/player";
import { compareNames } from "./name-order";
import { PLAYER_MARKER_FILE_NAME } from "./player-marker";
import { isBelowFolder, resolveInsideFolder } from "./player-paths";

/**
 * Lists what is in the player's folder, by album: each folder directly in it with every file below it,
 * and last, under an empty name, the files that lie directly in it. Albums and files are in the order of
 * their names; an album without files is left out, and so is the app's own marker file.
 */
export async function listPlayerAlbums(playerFolderPath: string): Promise<PlayerAlbum[]> {
  const entries = await readdir(playerFolderPath, { withFileTypes: true });
  const albumFolderNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort(compareNames);
  const albums = await Promise.all(
    albumFolderNames.map(async (name) => ({
      name,
      files: await listFilesBelow(join(playerFolderPath, name), playerFolderPath),
    })),
  );
  const looseFileEntries = entries.filter(
    (entry) => entry.isFile() && entry.name !== PLAYER_MARKER_FILE_NAME,
  );
  const looseFiles = await readPlayerFiles(looseFileEntries, playerFolderPath, playerFolderPath);
  return [...albums, { name: "", files: looseFiles }].filter((album) => album.files.length > 0);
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

/** Lists every file below an album's folder, named by its path inside the album. */
async function listFilesBelow(
  albumFolderPath: string,
  playerFolderPath: string,
): Promise<PlayerFile[]> {
  try {
    const entries = await readdir(albumFolderPath, { withFileTypes: true, recursive: true });
    const fileEntries = entries.filter((entry) => entry.isFile());
    return await readPlayerFiles(fileEntries, albumFolderPath, playerFolderPath);
  } catch {
    // A folder that can't be read (e.g. one of Windows' own on a drive's top level) shows no files
    return [];
  }
}

/** Reads the sizes of files and returns them by name; a file gone meanwhile is left out. */
async function readPlayerFiles(
  fileEntries: readonly Dirent[],
  albumFolderPath: string,
  playerFolderPath: string,
): Promise<PlayerFile[]> {
  const files = await Promise.all(
    fileEntries.map(async (entry): Promise<PlayerFile | null> => {
      const filePath = join(entry.parentPath, entry.name);
      const fileSize = await stat(filePath).then(
        (fileStatus) => fileStatus.size,
        () => null,
      );
      return fileSize === null
        ? null
        : {
            relativePath: relative(playerFolderPath, filePath),
            name: relative(albumFolderPath, filePath),
            sizeBytes: fileSize,
          };
    }),
  );
  return files
    .filter((file) => file !== null)
    .sort((first, second) => compareNames(first.name, second.name));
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

/** Removes the folders a deleted file was in that are empty now, up to the player's folder (which stays). */
async function removeEmptyFoldersAbove(filePath: string, playerFolderPath: string): Promise<void> {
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
