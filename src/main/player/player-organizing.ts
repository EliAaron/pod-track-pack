import { mkdir, rename, stat } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import type { OrganizingProgress, PlannedFileChanges, PlayerFile } from "@shared/player/player";
import type { SoundTagChanges } from "../downloads/sound-tags";
import { removeEmptyFoldersAbove } from "./player-files";
import { isSameName } from "./player-paths";

/** How many numbered names ("name (2).mp3" and on) are tried for a moved file before giving up. */
const MOST_NUMBERED_NAMES = 99;

/**
 * How much moving a file weighs in an organizing's progress, as many bytes rewritten for tags: a move on
 * the same drive is quick.
 */
const MOVE_WORK_BYTES = 256 * 1024;

/** What organizing the player's files works with. */
interface OrganizingWork {
  playerFolderPath: string;
  /**
   * Changes some tags of a file, in place, telling as it goes how much of the file is written again so
   * far.
   */
  changeTags: (
    filePath: string,
    changes: SoundTagChanges,
    onWrittenBytes: (writtenBytes: number) => void,
  ) => Promise<void>;
  /** Called before each file is changed, as its tags are, and once all are done. */
  onProgress: (progress: OrganizingProgress) => void;
}

/** A file to change, with its planned changes and how much work they are. */
interface FileToOrganize {
  file: Omit<PlayerFile, "plannedChanges">;
  changes: PlannedFileChanges;
  /** How much of it is written again for its tags (all of it; nothing when they stay). */
  tagWorkBytes: number;
  /** All its work: its tags, and its move. */
  workBytes: number;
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
    plannedChanges === null ? [] : [weighFileChanges(file, plannedChanges)],
  );
  const totalCount = filesToChange.length;
  const totalWorkBytes = filesToChange.reduce((sum, entry) => sum + entry.workBytes, 0);
  let doneWorkBytes = 0;
  let notChangedCount = 0;
  for (const [index, entry] of filesToChange.entries()) {
    const tellProgress = (fileDoneBytes: number) =>
      work.onProgress({
        organizedCount: index,
        totalCount,
        currentFileName: entry.file.name,
        doneFraction: (doneWorkBytes + fileDoneBytes) / Math.max(1, totalWorkBytes),
      });
    tellProgress(0);
    try {
      await organizeFile(entry, work, (writtenBytes) =>
        tellProgress(Math.min(writtenBytes, entry.tagWorkBytes)),
      );
    } catch (error) {
      notChangedCount++;
      console.warn(`"${entry.file.relativePath}" could not be organized.`, error);
    }
    doneWorkBytes += entry.workBytes;
  }
  work.onProgress({ organizedCount: totalCount, totalCount, currentFileName: "", doneFraction: 1 });
  return notChangedCount;
}

/** Weighs a file's planned changes: rewriting it for its tags weighs its size, a move weighs little. */
function weighFileChanges(
  file: Omit<PlayerFile, "plannedChanges">,
  changes: PlannedFileChanges,
): FileToOrganize {
  const tagWorkBytes = areTagsChanged(changes) ? file.sizeBytes : 0;
  const moveWorkBytes = isMoved(changes) ? MOVE_WORK_BYTES : 0;
  return { file, changes, tagWorkBytes, workBytes: tagWorkBytes + moveWorkBytes };
}

function areTagsChanged(changes: PlannedFileChanges): boolean {
  return changes.albumTag !== null || changes.titleTag !== null;
}

function isMoved(changes: PlannedFileChanges): boolean {
  return changes.folderName !== null || changes.fileName !== null;
}

/** Makes one file's planned changes: its tags first, then its folder and name. */
async function organizeFile(
  { file, changes }: FileToOrganize,
  work: OrganizingWork,
  onTagBytesWritten: (writtenBytes: number) => void,
): Promise<void> {
  const filePath = join(work.playerFolderPath, file.relativePath);
  if (areTagsChanged(changes)) {
    await work.changeTags(
      filePath,
      { album: changes.albumTag, title: changes.titleTag },
      onTagBytesWritten,
    );
  }
  if (isMoved(changes)) {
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
