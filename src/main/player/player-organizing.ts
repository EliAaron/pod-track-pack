import { mkdir, rename, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import type { PlayerFile } from "@shared/player/player";
import { createAlbumFolderName } from "../downloads/episode-file-name";
import { removeEmptyFoldersAbove } from "./player-files";

/** How many numbered names ("name (2).mp3" and on) are tried for a moved file before giving up. */
const MOST_NUMBERED_NAMES = 99;

/**
 * Moves each misplaced file (see `PlayerFile.isMisplaced`) into its album's folder directly in the
 * player's folder, under its own name, or a numbered one when that is taken. A folder a file left empty
 * is removed. Returns how many files couldn't be moved; the others stay moved.
 */
export async function moveFilesIntoAlbumFolders(
  playerFolderPath: string,
  files: readonly PlayerFile[],
): Promise<number> {
  let notMovedCount = 0;
  for (const file of files) {
    if (file.isMisplaced && file.albumTag !== null) {
      try {
        await moveIntoAlbumFolder(playerFolderPath, file, file.albumTag);
      } catch (error) {
        notMovedCount++;
        console.warn(`"${file.relativePath}" could not be moved into its album's folder.`, error);
      }
    }
  }
  return notMovedCount;
}

async function moveIntoAlbumFolder(
  playerFolderPath: string,
  file: PlayerFile,
  albumTag: string,
): Promise<void> {
  const sourcePath = join(playerFolderPath, file.relativePath);
  const albumFolderPath = join(playerFolderPath, createAlbumFolderName(albumTag));
  await mkdir(albumFolderPath, { recursive: true });
  await rename(sourcePath, await findFreePath(albumFolderPath, file.name));
  await removeEmptyFoldersAbove(sourcePath, playerFolderPath);
}

/** Returns a path in the folder for a file of the name that no file takes yet: "name (2).mp3" and on. */
async function findFreePath(folderPath: string, fileName: string): Promise<string> {
  const extension = extname(fileName);
  const stem = fileName.slice(0, fileName.length - extension.length);
  for (let number = 1; number <= MOST_NUMBERED_NAMES; number++) {
    const candidateName = number === 1 ? fileName : `${stem} (${number})${extension}`;
    const candidatePath = join(folderPath, candidateName);
    if (!(await isPathTaken(candidatePath))) {
      return candidatePath;
    }
  }
  throw new Error(`No free name for "${fileName}" in "${folderPath}".`);
}

async function isPathTaken(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}
