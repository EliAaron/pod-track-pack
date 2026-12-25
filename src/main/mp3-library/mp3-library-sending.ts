import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, rmdir, stat, utimes } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { CopyingFile, SendingProgress } from "@shared/mp3-library/mp3-library";
import { isolateLeftToRight } from "@shared/text/text-direction";
import { throttle } from "@shared/timing/throttle";
import { PlainFailure } from "../failures/plain-failure";
import { readDriveSpace } from "./drive-space";
import { readMp3LibraryMarkerId } from "./mp3-library-marker";
import { getWaitingFileRelativePath, type WaitingFile } from "./waiting-files";

/** The ending of a copy's name while it is being written, so a broken copy never looks complete. */
const UNFINISHED_COPY_SUFFIX = ".part";

/** How much of a file is copied at a time. */
const COPY_CHUNK_BYTES = 1024 * 1024;

/** The shortest time between two reports of how far a file's copying is. */
const PROGRESS_REPORT_INTERVAL_MILLISECONDS = 250;

/** How far a sending is, as it is told while it goes on. */
export interface SendingReport extends Omit<SendingProgress, "times"> {
  /**
   * The MP3 library's free space as far as the copying is; null when it can't be read. The drive's own
   * count runs ahead of the copying, so what is still to be copied would count twice.
   */
  freeBytes: number | null;
}

/** How a sending is done, and who hears of it. */
interface SendingOptions {
  /** True removes a file's copy on the computer once its copy in the MP3 library was checked. */
  isComputerCopyRemoved: boolean;
  /** Asked before each file is copied: false leaves the file out (it isn't to be sent any more). */
  isStillWanted: (file: WaitingFile) => boolean;
  /** Called before each file is copied, and a few times a second while it is. */
  onProgress: (progress: SendingReport) => void;
  /**
   * Called after each file was copied and checked. `isComputerCopyLeft` is true when its copy on the
   * computer stays (as asked, or because it couldn't be removed).
   */
  onFileSent: (file: WaitingFile, isComputerCopyLeft: boolean) => void;
}

/** Thrown when a file is larger than the MP3 library's free space. */
class NoRoomOnMp3Library extends Error {}

/**
 * Copies files into the MP3 library's folder, each into its album's folder, one at a time and in order. Stops
 * at the first file that can't be copied, failing with a `PlainFailure` that says why and how many files
 * were not sent; the files before it stay sent. A file that isn't wanted any more when its turn comes is
 * left out.
 */
export async function sendFilesToMp3Library(
  files: readonly WaitingFile[],
  mp3LibraryFolderPath: string,
  options: SendingOptions,
): Promise<void> {
  const totalBytes = files.reduce((sum, file) => sum + file.sizeBytes, 0);
  const tellProgress = (progress: Omit<SendingReport, "totalCount" | "totalBytes">) =>
    options.onProgress({ ...progress, totalCount: files.length, totalBytes });
  let sentFilesBytes = 0;
  // As read before the file that is copied now: its copying is counted from there
  let freeBytes = await readFreeBytes(mp3LibraryFolderPath);
  for (const [index, file] of files.entries()) {
    if (!options.isStillWanted(file)) {
      sentFilesBytes += file.sizeBytes;
      continue;
    }
    const tellFileProgress = (copiedBytes: number) =>
      tellProgress({
        sentCount: index,
        currentFileName: file.name,
        currentFile: describeCopyingFile(file, copiedBytes),
        sentBytes: sentFilesBytes + copiedBytes,
        freeBytes: freeBytes === null ? null : Math.max(0, freeBytes - copiedBytes),
      });
    tellFileProgress(0);
    try {
      // A file removed from the waiting folder meanwhile (e.g. by hand) doesn't wait any more
      if (await isFileThere(file.path)) {
        requireRoomFor(file, freeBytes);
        const isComputerCopyLeft = await sendFile(file, mp3LibraryFolderPath, {
          ...options,
          onCopiedBytes: throttle(tellFileProgress, PROGRESS_REPORT_INTERVAL_MILLISECONDS),
        });
        freeBytes = await readFreeBytes(mp3LibraryFolderPath);
        options.onFileSent(file, isComputerCopyLeft);
      }
    } catch (error) {
      throw await describeStoppedSending(error, file, mp3LibraryFolderPath, files.length - index);
    }
    sentFilesBytes += file.sizeBytes;
  }
  tellProgress({
    sentCount: files.length,
    // The last file stays named, as the work it was last at
    currentFileName: files.at(-1)?.name ?? "",
    currentFile: null,
    sentBytes: totalBytes,
    freeBytes,
  });
}

function describeCopyingFile(file: WaitingFile, copiedBytes: number): CopyingFile {
  return {
    relativePath: getWaitingFileRelativePath(file),
    sizeBytes: file.sizeBytes,
    copiedBytes,
  };
}

/** How one file is sent. */
interface FileSending extends Pick<SendingOptions, "isComputerCopyRemoved"> {
  /** Called as the file is copied, with how much of it is copied so far. */
  onCopiedBytes: (copiedBytes: number) => void;
}

/**
 * Sends one file: copies and checks it, and only then removes the computer's copy, where asked. Returns
 * true when the computer's copy is left.
 */
async function sendFile(
  file: WaitingFile,
  mp3LibraryFolderPath: string,
  { isComputerCopyRemoved, onCopiedBytes }: FileSending,
): Promise<boolean> {
  const albumFolderPath = join(mp3LibraryFolderPath, file.albumFolderName);
  await mkdir(albumFolderPath, { recursive: true });
  await copyChecked(file.path, join(albumFolderPath, file.name), onCopiedBytes);
  return !(isComputerCopyRemoved && (await removeComputerCopy(file.path)));
}

async function isFileThere(filePath: string): Promise<boolean> {
  return stat(filePath).then(
    () => true,
    () => false,
  );
}

async function readFreeBytes(folderPath: string): Promise<number | null> {
  const space = await readDriveSpace(folderPath);
  return space?.freeBytes ?? null;
}

function requireRoomFor(file: WaitingFile, freeBytes: number | null): void {
  if (freeBytes !== null && freeBytes < file.sizeBytes) {
    throw new NoRoomOnMp3Library();
  }
}

/**
 * Copies a file under a temporary name, makes sure the copy has reached the drive and is as large as the
 * file, and only then gives it its name (replacing a file of that name). A copy that fails leaves nothing
 * behind.
 */
async function copyChecked(
  sourcePath: string,
  targetPath: string,
  onCopiedBytes: (copiedBytes: number) => void,
): Promise<void> {
  const unfinishedCopyPath = `${targetPath}${UNFINISHED_COPY_SUFFIX}`;
  try {
    await copyTellingProgress(sourcePath, unfinishedCopyPath, onCopiedBytes);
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

/**
 * Copies a file part by part (replacing a file of the copy's name), telling how much is copied as it goes.
 * The copy keeps the file's times, as Windows' own copying does.
 */
async function copyTellingProgress(
  sourcePath: string,
  targetPath: string,
  onCopiedBytes: (copiedBytes: number) => void,
): Promise<void> {
  let copiedBytes = 0;
  const progressCounter = new Transform({
    transform(chunk: Buffer, _encoding, passOn) {
      copiedBytes += chunk.length;
      onCopiedBytes(copiedBytes);
      passOn(null, chunk);
    },
  });
  await pipeline(
    createReadStream(sourcePath, { highWaterMark: COPY_CHUNK_BYTES }),
    progressCounter,
    createWriteStream(targetPath),
  );
  const { atime, mtime } = await stat(sourcePath);
  await utimes(targetPath, atime, mtime);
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
  mp3LibraryFolderPath: string,
  notSentCount: number,
): Promise<PlainFailure> {
  const notSent = notSentCount === 1 ? "1 file not sent" : `${notSentCount} files not sent`;
  const errorCode = (error as NodeJS.ErrnoException | undefined)?.code;
  if (error instanceof NoRoomOnMp3Library || errorCode === "ENOSPC") {
    return new PlainFailure(`MP3 library is full: ${notSent}.`, { cause: error });
  }
  if ((await readMp3LibraryMarkerId(mp3LibraryFolderPath)) === null) {
    return new PlainFailure(`MP3 library disconnected: ${notSent}.`, { cause: error });
  }
  const detail = errorCode ?? (error instanceof Error ? error.message : String(error));
  return new PlainFailure(
    `"${isolateLeftToRight(file.name)}" couldn't be copied to the MP3 library (${detail}): ${notSent}.`,
    {
      cause: error,
    },
  );
}
