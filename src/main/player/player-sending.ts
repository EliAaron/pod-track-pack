import { copyFile, mkdir, open, rename, rm, rmdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { SendingProgress } from "@shared/player/player";
import { PlainFailure } from "../failures/plain-failure";
import { readDriveSpace } from "./drive-space";
import { readPlayerMarkerId } from "./player-marker";
import type { WaitingFile } from "./waiting-files";

/** The ending of a copy's name while it is being written, so a broken copy never looks complete. */
const UNFINISHED_COPY_SUFFIX = ".part";

/** How a sending is done, and who hears of it. */
interface SendingOptions {
  /** True removes a file's copy on the computer once its copy on the player was checked. */
  isComputerCopyRemoved: boolean;
  /** Called before each file is copied. */
  onProgress: (progress: SendingProgress) => void;
  /**
   * Called after each file was copied and checked. `isComputerCopyLeft` is true when its copy on the
   * computer stays (as asked, or because it couldn't be removed).
   */
  onFileSent: (file: WaitingFile, isComputerCopyLeft: boolean) => void;
}

/** Thrown when a file is larger than the player's free space. */
class NoRoomOnPlayer extends Error {}

/**
 * Copies files into the player's folder, each into its album's folder, one at a time and in order. Stops
 * at the first file that can't be copied, failing with a `PlainFailure` that says why and how many files
 * were not sent; the files before it stay sent.
 */
export async function sendFilesToPlayer(
  files: readonly WaitingFile[],
  playerFolderPath: string,
  options: SendingOptions,
): Promise<void> {
  for (const [index, file] of files.entries()) {
    options.onProgress({ sentCount: index, totalCount: files.length, currentFileName: file.name });
    try {
      // A file removed from the waiting folder meanwhile (e.g. by hand) doesn't wait any more
      if (await isFileThere(file.path)) {
        const isComputerCopyLeft = await sendFile(file, playerFolderPath, options);
        options.onFileSent(file, isComputerCopyLeft);
      }
    } catch (error) {
      throw await describeStoppedSending(error, file, playerFolderPath, files.length - index);
    }
  }
}

/**
 * Sends one file: copies and checks it, and only then removes the computer's copy, where asked. Returns
 * true when the computer's copy is left.
 */
async function sendFile(
  file: WaitingFile,
  playerFolderPath: string,
  { isComputerCopyRemoved }: Pick<SendingOptions, "isComputerCopyRemoved">,
): Promise<boolean> {
  const albumFolderPath = join(playerFolderPath, file.albumFolderName);
  await mkdir(albumFolderPath, { recursive: true });
  await requireRoomFor(file, playerFolderPath);
  await copyChecked(file.path, join(albumFolderPath, file.name));
  return !(isComputerCopyRemoved && (await removeComputerCopy(file.path)));
}

async function isFileThere(filePath: string): Promise<boolean> {
  return stat(filePath).then(
    () => true,
    () => false,
  );
}

async function requireRoomFor(file: WaitingFile, playerFolderPath: string): Promise<void> {
  const space = await readDriveSpace(playerFolderPath);
  if (space !== null && space.freeBytes < file.sizeBytes) {
    throw new NoRoomOnPlayer();
  }
}

/**
 * Copies a file under a temporary name, makes sure the copy has reached the drive and is as large as the
 * file, and only then gives it its name (replacing a file of that name). A copy that fails leaves nothing
 * behind.
 */
async function copyChecked(sourcePath: string, targetPath: string): Promise<void> {
  const unfinishedCopyPath = `${targetPath}${UNFINISHED_COPY_SUFFIX}`;
  try {
    await copyFile(sourcePath, unfinishedCopyPath);
    await writeThroughToDrive(unfinishedCopyPath);
    const [source, copy] = await Promise.all([stat(sourcePath), stat(unfinishedCopyPath)]);
    if (copy.size !== source.size) {
      throw new Error(`The copy has ${copy.size} bytes of ${source.size}.`);
    }
    await rename(unfinishedCopyPath, targetPath);
  } catch (error) {
    await rm(unfinishedCopyPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

/** Waits until Windows has written a file out to its drive, so unplugging right after can't lose it. */
async function writeThroughToDrive(filePath: string): Promise<void> {
  const file = await open(filePath, "r+");
  try {
    await file.sync();
  } finally {
    await file.close();
  }
}

/**
 * Removes a sent file's copy on the computer, and its album's folder when that leaves it empty. Returns
 * false when the copy couldn't be removed (e.g. another program holds it open): it then stays.
 */
async function removeComputerCopy(filePath: string): Promise<boolean> {
  try {
    await rm(filePath);
  } catch (error) {
    console.warn(`The sent file "${filePath}" could not be removed from the computer.`, error);
    return false;
  }
  // Fails while the folder still holds files, which then simply stays
  await rmdir(dirname(filePath)).catch(() => undefined);
  return true;
}

/** Says in plain words why the sending stopped at a file, and how many files were not sent. */
async function describeStoppedSending(
  error: unknown,
  file: WaitingFile,
  playerFolderPath: string,
  notSentCount: number,
): Promise<PlainFailure> {
  const notSent =
    notSentCount === 1 ? "1 file was not sent" : `${notSentCount} files were not sent`;
  const errorCode = (error as NodeJS.ErrnoException | undefined)?.code;
  if (error instanceof NoRoomOnPlayer || errorCode === "ENOSPC") {
    return new PlainFailure(`The player is full: ${notSent}.`, { cause: error });
  }
  if ((await readPlayerMarkerId(playerFolderPath)) === null) {
    return new PlainFailure(`The player was unplugged: ${notSent}.`, { cause: error });
  }
  const detail = errorCode ?? (error instanceof Error ? error.message : String(error));
  return new PlainFailure(
    `"${file.name}" couldn't be copied to the player (${detail}): ${notSent}.`,
    {
      cause: error,
    },
  );
}
