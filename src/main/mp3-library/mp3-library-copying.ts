import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat, utimes } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { CopyingFile, CopyingProgress } from "@shared/mp3-library/mp3-library";
import { throttle } from "@shared/timing/throttle";
import { readDriveSpace } from "./drive-space";
import { readMp3LibraryMarkerId } from "./mp3-library-marker";
import { UNFINISHED_FILE_SUFFIXES } from "./unfinished-files";

/** How much of a file is copied at a time. */
const COPY_CHUNK_BYTES = 1024 * 1024;

/** The shortest time between two reports of how far a file's copying is. */
const PROGRESS_REPORT_INTERVAL_MILLISECONDS = 250;

/** How far a copying is, as it is told while it goes on. */
export interface CopyingReport extends Omit<CopyingProgress, "times"> {
  /**
   * The MP3 library's free space as far as the copying is; null when it can't be read. The drive's own
   * count runs ahead of the copying, so what is still to be copied would count twice.
   */
  freeBytes: number | null;
}

/** A file to copy into an MP3 library. */
export interface FileToCopy extends Omit<CopyingFile, "copiedBytes"> {
  /** Its full path. */
  path: string;
}

/** How files are copied, and who hears of it. */
export interface CopyingOptions<TFile extends FileToCopy> {
  /** Asked before each file is copied: false leaves the file out (it isn't to be copied any more). */
  isStillWanted?: (file: TFile) => boolean;
  /**
   * Asked when a file isn't there: false tells that everything it was among is out of reach (its drive was
   * unplugged), so the copying stops; otherwise that file alone is left out. Always there without it.
   */
  isSourceConnected?: () => Promise<boolean>;
  /** Called with each file just before it is copied. */
  onFileStarted?: (file: TFile) => void;
  /** Called before each file is copied, and a few times a second while it is. */
  onProgress: (progress: CopyingReport) => void;
  /** Called after each file was copied and checked; the next file waits until it settles. */
  onFileCopied: (file: TFile) => Promise<void>;
}

/** What stopped a copying: no room, a library that was disconnected, or a file that couldn't be copied. */
type CopyingObstacle = "noRoom" | "targetDisconnected" | "sourceDisconnected" | "fileFailed";

/** Thrown when copying files into an MP3 library stops before all of them are copied. */
export class CopyingStopped extends Error {
  /**
   * @param fileName The name of the file it stopped at.
   * @param detail What went wrong with that file, e.g. "EIO".
   * @param notCopiedCount How many files weren't copied, that one included.
   */
  constructor(
    readonly obstacle: CopyingObstacle,
    readonly fileName: string,
    readonly detail: string,
    readonly notCopiedCount: number,
    options: ErrorOptions,
  ) {
    super(`Copying stopped at "${fileName}": ${obstacle} (${detail}).`, options);
  }
}

/** Thrown when a file is larger than the MP3 library's free space. */
class NoRoomInMp3Library extends Error {}

/** Thrown when the files to copy are out of reach. */
class SourceDisconnected extends Error {}

/**
 * Copies files into the MP3 library's folder, one at a time and in order. Stops at the first file that can't
 * be copied, failing with a `CopyingStopped`; the files before it stay copied. A file that isn't wanted any
 * more when its turn comes, or is gone (e.g. deleted by hand), is left out.
 */
export async function copyFilesIntoMp3Library<TFile extends FileToCopy>(
  files: readonly TFile[],
  mp3LibraryFolderPath: string,
  options: CopyingOptions<TFile>,
): Promise<void> {
  const totalBytes = files.reduce((sum, file) => sum + file.sizeBytes, 0);
  const tellProgress = (progress: Omit<CopyingReport, "totalCount" | "totalBytes">) =>
    options.onProgress({ ...progress, totalCount: files.length, totalBytes });
  let finishedBytes = 0;
  // As read before the file that is copied now: its copying is counted from there
  let freeBytes = await readFreeBytes(mp3LibraryFolderPath);
  for (const [index, file] of files.entries()) {
    if (options.isStillWanted?.(file) ?? true) {
      const tellFileProgress = (copiedBytes: number) =>
        tellProgress({
          copiedCount: index,
          currentFileName: file.name,
          currentFile: describeCopyingFile(file, copiedBytes),
          copiedBytes: finishedBytes + copiedBytes,
          freeBytes: freeBytes === null ? null : Math.max(0, freeBytes - copiedBytes),
        });
      options.onFileStarted?.(file);
      tellFileProgress(0);
      try {
        if (await isFileStillThere(file, options.isSourceConnected)) {
          requireRoomFor(file, freeBytes);
          const targetPath = join(mp3LibraryFolderPath, file.relativePath);
          const onCopiedBytes = throttle(tellFileProgress, PROGRESS_REPORT_INTERVAL_MILLISECONDS);
          await copyChecked(file.path, targetPath, onCopiedBytes);
          freeBytes = await readFreeBytes(mp3LibraryFolderPath);
          await options.onFileCopied(file);
        }
      } catch (error) {
        const obstacle = await findObstacle(error, mp3LibraryFolderPath, options.isSourceConnected);
        const notCopiedCount = files.length - index;
        throw new CopyingStopped(obstacle, file.name, readErrorDetail(error), notCopiedCount, {
          cause: error,
        });
      }
    }
    finishedBytes += file.sizeBytes;
  }
  tellProgress({
    copiedCount: files.length,
    // The last file stays named, as the work it was last at
    currentFileName: files.at(-1)?.name ?? "",
    currentFile: null,
    copiedBytes: totalBytes,
    freeBytes,
  });
}

function describeCopyingFile(
  { sourceLibraryId, sourceRelativePath, relativePath, name, albumName, sizeBytes }: FileToCopy,
  copiedBytes: number,
): CopyingFile {
  return {
    sourceLibraryId,
    sourceRelativePath,
    relativePath,
    name,
    albumName,
    sizeBytes,
    copiedBytes,
  };
}

/** Returns false for a file that is gone. Fails when everything it was among is out of reach. */
async function isFileStillThere(
  file: FileToCopy,
  isSourceConnected: CopyingOptions<FileToCopy>["isSourceConnected"],
): Promise<boolean> {
  const isThere = await stat(file.path).then(
    () => true,
    () => false,
  );
  if (!isThere && !((await isSourceConnected?.()) ?? true)) {
    throw new SourceDisconnected();
  }
  return isThere;
}

async function readFreeBytes(folderPath: string): Promise<number | null> {
  const space = await readDriveSpace(folderPath);
  return space?.freeBytes ?? null;
}

function requireRoomFor(file: FileToCopy, freeBytes: number | null): void {
  if (freeBytes !== null && freeBytes < file.sizeBytes) {
    throw new NoRoomInMp3Library();
  }
}

/**
 * Copies a file under a temporary name (into a folder that is made where it isn't there), makes sure the
 * copy has reached the drive and is as large as the file, and only then gives it its name (replacing a file
 * of that name). A copy that fails leaves no file behind; one that is cut off is removed when the library
 * is next found (see `removeUnfinishedFiles`).
 */
async function copyChecked(
  sourcePath: string,
  targetPath: string,
  onCopiedBytes: (copiedBytes: number) => void,
): Promise<void> {
  const unfinishedCopyPath = `${targetPath}${UNFINISHED_FILE_SUFFIXES.copy}`;
  await mkdir(dirname(targetPath), { recursive: true });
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

/** Finds out what stopped the copying, from the error a file's copying ended with. */
async function findObstacle(
  error: unknown,
  mp3LibraryFolderPath: string,
  isSourceConnected: CopyingOptions<FileToCopy>["isSourceConnected"],
): Promise<CopyingObstacle> {
  if (error instanceof NoRoomInMp3Library || readErrorCode(error) === "ENOSPC") {
    return "noRoom";
  }
  if ((await readMp3LibraryMarkerId(mp3LibraryFolderPath)) === null) {
    return "targetDisconnected";
  }
  return ((await isSourceConnected?.()) ?? true) ? "fileFailed" : "sourceDisconnected";
}

/** Returns Windows' code of an error of the file system, e.g. "EIO"; undefined for any other error. */
function readErrorCode(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException | undefined)?.code;
}

function readErrorDetail(error: unknown): string {
  return readErrorCode(error) ?? (error instanceof Error ? error.message : String(error));
}
