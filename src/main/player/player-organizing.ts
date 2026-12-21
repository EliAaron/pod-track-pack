import { mkdir, rename, stat } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import type { OrganizingProgress, PlannedFileChanges, PlayerFile } from "@shared/player/player";
import type { SoundTagChanges } from "../downloads/sound-tags";
import { removeEmptyFoldersAbove } from "./player-files";
import { isSameName } from "./player-paths";

/** How many numbered names ("name (2).mp3" and on) are tried for a moved file before giving up. */
const MOST_NUMBERED_NAMES = 99;

/** What organizing the player's files works with. */
interface OrganizingWork {
  playerFolderPath: string;
  /** Changes some tags of a file, in place. */
  changeTags: (filePath: string, changes: SoundTagChanges) => Promise<void>;
  /** Called before each file is changed, and once all are done. */
  onProgress: (progress: OrganizingProgress) => void;
}

/**
 * Makes the planned changes of the player's files (see `PlayerFile.plannedChanges`), one file after
 * another: first its tags, then its folder and name, under a numbered name when another file takes it. A
 * folder a file left empty is removed. Returns how many files couldn't be changed; the others stay
 * changed.
 */
export async function organizePlayerFiles(
  files: readonly PlayerFile[],
  work: OrganizingWork,
): Promise<number> {
  const filesToChange = files.flatMap(({ plannedChanges, ...file }) =>
    plannedChanges === null ? [] : [{ file, changes: plannedChanges }],
  );
  const totalCount = filesToChange.length;
  let notChangedCount = 0;
  for (const [index, { file, changes }] of filesToChange.entries()) {
    work.onProgress({ organizedCount: index, totalCount });
    try {
      await organizeFile(file, changes, work);
    } catch (error) {
      notChangedCount++;
      console.warn(`"${file.relativePath}" could not be organized.`, error);
    }
  }
  work.onProgress({ organizedCount: totalCount, totalCount });
  return notChangedCount;
}

/** Makes one file's planned changes: its tags first, then its folder and name. */
async function organizeFile(
  file: Pick<PlayerFile, "relativePath" | "name">,
  changes: PlannedFileChanges,
  work: OrganizingWork,
): Promise<void> {
  const filePath = join(work.playerFolderPath, file.relativePath);
  if (changes.albumTag !== null || changes.titleTag !== null) {
    await work.changeTags(filePath, { album: changes.albumTag, title: changes.titleTag });
  }
  if (changes.folderName !== null || changes.fileName !== null) {
    const folderPath =
      changes.folderName === null
        ? dirname(filePath)
        : join(work.playerFolderPath, changes.folderName);
    await moveFile(filePath, folderPath, changes.fileName ?? file.name);
    await removeEmptyFoldersAbove(filePath, work.playerFolderPath);
  }
}

/**
 * Moves a file into a folder (made when it isn't there) under a name, or a numbered one when another file
 * takes that name. A new name that differs only in letter case renames the file itself.
 */
async function moveFile(filePath: string, folderPath: string, fileName: string): Promise<void> {
  await mkdir(folderPath, { recursive: true });
  const targetPath = join(folderPath, fileName);
  // To Windows that name is the file's own: taken, but by the file itself
  const isFileItself = isSameName(targetPath, filePath);
  await rename(filePath, isFileItself ? targetPath : await findFreePath(folderPath, fileName));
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
