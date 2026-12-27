import type { CopyingFile, CopyingProgress } from "@shared/mp3-library/mp3-library";
import { throttle } from "@shared/timing/throttle";
import type { OpenedFile } from "../files/opened-file";
import type { SoundFileTags } from "../sound-files/sound-tag-reader";
import { NoRoomInStorage, type LibraryStorage } from "./library-kind";

/** The shortest time between two reports of how far a file's copying is. */
const PROGRESS_REPORT_INTERVAL_MILLISECONDS = 250;

/** How far a copying is, as it is told while it goes on. */
export interface CopyingReport extends Omit<CopyingProgress, "times"> {
  /**
   * The MP3 library's free space as far as the copying is; null when it can't be read. The storage's own
   * count runs ahead of the copying, so what is still to be copied would count twice.
   */
  freeBytes: number | null;
}

/** A file to copy into an MP3 library. */
export interface FileToCopy extends Omit<CopyingFile, "copiedBytes"> {
  tags: SoundFileTags;
  /** Opens it to be read; returns null when it is gone. */
  open: () => Promise<OpenedFile | null>;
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

/** Thrown when the files to copy are out of reach. */
class SourceDisconnected extends Error {}

/** Returns how far a copying is as it begins: nothing of the files has been copied. */
export function describeCopyingStart(
  files: readonly FileToCopy[],
  freeBytes: number | null,
): CopyingReport {
  return {
    copiedCount: 0,
    totalCount: files.length,
    currentFileName: files[0]?.name ?? "",
    currentFile: null,
    copiedBytes: 0,
    totalBytes: addUpSizes(files),
    freeBytes,
  };
}

/**
 * Copies files into an MP3 library's storage, one at a time and in order. Stops at the first file that can't
 * be copied, failing with a `CopyingStopped`; the files before it stay copied. A file that isn't wanted any
 * more when its turn comes, or is gone (e.g. deleted by hand), is left out.
 */
export async function copyFilesIntoMp3Library<TFile extends FileToCopy>(
  files: readonly TFile[],
  storage: LibraryStorage,
  options: CopyingOptions<TFile>,
): Promise<void> {
  const totalBytes = addUpSizes(files);
  const tellProgress = (progress: Omit<CopyingReport, "totalCount" | "totalBytes">) =>
    options.onProgress({ ...progress, totalCount: files.length, totalBytes });
  let finishedBytes = 0;
  // As read before the file that is copied now: its copying is counted from there
  let freeBytes = await readFreeBytes(storage);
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
        const openedFile = await openFile(file, options.isSourceConnected);
        if (openedFile !== null) {
          requireRoomFor(openedFile, freeBytes);
          const onCopiedBytes = throttle(tellFileProgress, PROGRESS_REPORT_INTERVAL_MILLISECONDS);
          await storage.putFile(file, openedFile, onCopiedBytes);
          freeBytes = await readFreeBytes(storage);
          await options.onFileCopied(file);
        }
      } catch (error) {
        const obstacle = await findObstacle(error, storage, options.isSourceConnected);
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

function addUpSizes(files: readonly FileToCopy[]): number {
  return files.reduce((sum, file) => sum + file.sizeBytes, 0);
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

/** Opens a file; returns null for one that is gone. Fails when everything it was among is out of reach. */
async function openFile(
  file: FileToCopy,
  isSourceConnected: CopyingOptions<FileToCopy>["isSourceConnected"],
): Promise<OpenedFile | null> {
  const openedFile = await file.open();
  if (openedFile === null && !((await isSourceConnected?.()) ?? true)) {
    throw new SourceDisconnected();
  }
  return openedFile;
}

async function readFreeBytes(storage: LibraryStorage): Promise<number | null> {
  const space = await storage.readSpace();
  return space?.freeBytes ?? null;
}

function requireRoomFor({ sizeBytes }: OpenedFile, freeBytes: number | null): void {
  if (freeBytes !== null && freeBytes < sizeBytes) {
    throw new NoRoomInStorage();
  }
}

/** Finds out what stopped the copying, from the error a file's copying ended with. */
async function findObstacle(
  error: unknown,
  storage: LibraryStorage,
  isSourceConnected: CopyingOptions<FileToCopy>["isSourceConnected"],
): Promise<CopyingObstacle> {
  if (error instanceof NoRoomInStorage) {
    return "noRoom";
  }
  if (!(await storage.isConnected())) {
    return "targetDisconnected";
  }
  return ((await isSourceConnected?.()) ?? true) ? "fileFailed" : "sourceDisconnected";
}

/**
 * Returns what went wrong, to be written inside a line: Windows' code of an error of the file system, e.g.
 * "EIO", or its message.
 */
function readErrorDetail(error: unknown): string {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  const message = error instanceof Error ? error.message : String(error);
  return code ?? message.replace(/\.$/, "");
}
