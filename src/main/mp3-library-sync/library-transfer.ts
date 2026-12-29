import {
  readCopyingDoneFraction,
  type TransferKind,
  type TransferProgress,
} from "@shared/mp3-library/mp3-library";
import { isolateDirection, isolateLeftToRight } from "@shared/text/text-direction";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import { writeFileCount } from "../mp3-library/file-count";
import type { Mp3Library } from "../mp3-library/mp3-library";
import { CopyingStopped, type CopyingReport } from "../mp3-library/mp3-library-copying";
import { TimedProgress } from "../timing/timed-progress";
import type { AlbumFile, PlannedCopy } from "./copy-plan";

/** Files to copy from one MP3 library to another. */
interface CopyingPart {
  source: Mp3Library;
  target: Mp3Library;
  copies: readonly PlannedCopy[];
  /** Called after each file was copied and checked; the next one waits until it settles. */
  onFileCopied?: (file: AlbumFile) => Promise<void>;
}

/** How a transfer ended: it did what it could, or the user stopped it before. */
export type TransferEnd = "finished" | "stoppedByUser";

/** How far a transfer is, without its times. */
interface TransferReport extends Omit<TransferProgress, "times"> {
  /** The free space of the library that is copied to; undefined while nothing is copied yet. */
  targetFreeBytes?: number | null;
}

/**
 * Runs a transfer between two MP3 libraries, with both kept for it: nothing else changes their files
 * meanwhile. When one can't be kept, nothing is done. What couldn't be done shows in both at the end, also
 * that the user stopped it (see `Mp3Library.stopCopying`): what was done until then stays.
 */
export async function runLibraryTransfer(
  kind: TransferKind,
  libraries: readonly [Mp3Library, Mp3Library],
  work: (transfer: LibraryTransfer) => Promise<void>,
): Promise<TransferEnd> {
  const transfer = new LibraryTransfer(kind, libraries);
  const keptLibraries: Mp3Library[] = [];
  try {
    for (const library of libraries) {
      transfer.stopWith(keepForTransfer(library));
      keptLibraries.push(library);
    }
    transfer.showStart();
    await work(transfer);
  } catch (error) {
    transfer.noteFailure(error);
  }
  transfer.stopShowing();
  libraries.forEach((library) => library.showTransferFailure(transfer.failureReason));
  await Promise.all(keptLibraries.map((library) => library.endTransfer()));
  return transfer.isStopped ? "stoppedByUser" : "finished";
}

/**
 * Keeps a library for a transfer; returns the signal that fires when the user stops the copying in it. Fails
 * with a plain reason that names the library when it can't be kept.
 */
function keepForTransfer(library: Mp3Library): AbortSignal {
  try {
    return library.startTransfer();
  } catch (error) {
    throw new PlainFailure(`${writeName(library)}: ${describeFailure(error)}`, { cause: error });
  }
}

/**
 * A transfer between two MP3 libraries while it runs: copies and deletes files, shows in both libraries how
 * far it is, and gathers what couldn't be done. Once the user stopped it, it copies and deletes nothing more.
 */
class LibraryTransfer {
  private readonly failureReasons: string[] = [];
  private readonly progress: TimedProgress<TransferReport>;
  /** The signals that the user stops the transfer by: one of each library that is kept for it. */
  private readonly stopSignals: AbortSignal[] = [];
  /** How many files weren't copied as the user stopped the transfer. */
  private notCopiedAfterStopCount = 0;

  constructor(
    private readonly kind: TransferKind,
    private readonly libraries: readonly [Mp3Library, Mp3Library],
  ) {
    this.progress = new TimedProgress<TransferReport>(
      readCopyingDoneFraction,
      ({ targetFreeBytes, ...transfer }) => {
        for (const library of libraries) {
          const isTarget = library.id === transfer.targetLibraryId;
          library.showTransfer(transfer, isTarget ? targetFreeBytes : undefined);
        }
      },
    );
  }

  /** Has the transfer stop when a signal fires. */
  stopWith(stopSignal: AbortSignal): void {
    this.stopSignals.push(stopSignal);
  }

  /** True once the user stopped the transfer. */
  get isStopped(): boolean {
    return this.stopSignals.some((stopSignal) => stopSignal.aborted);
  }

  /** Shows that the transfer runs, before it is known what there is to copy. */
  showStart(): void {
    const [source, target] = this.libraries;
    this.progress.note({
      kind: this.kind,
      sourceLibraryId: source.id,
      targetLibraryId: target.id,
      copiedCount: 0,
      totalCount: 0,
      currentFileName: "",
      currentFile: null,
      copiedBytes: 0,
      totalBytes: 0,
    });
  }

  /** Stops showing how far the transfer is: it is over. */
  stopShowing(): void {
    this.progress.stop();
  }

  /** What couldn't be done, in plain words, first that the user stopped it; null when all was done. */
  get failureReason(): string | null {
    const reasons = this.isStopped
      ? [describeStop(this.notCopiedAfterStopCount), ...this.failureReasons]
      : this.failureReasons;
    return reasons.length > 0 ? reasons.join(" ") : null;
  }

  /** Notes what a part of the transfer failed with. */
  noteFailure(error: unknown): void {
    if (!(error instanceof PlainFailure)) {
      console.error("Copying between the MP3 libraries failed.", error);
    }
    this.failureReasons.push(describeFailure(error));
  }

  /**
   * Copies files, one part after the other. A part that stops before its end doesn't keep the next one from
   * being copied.
   */
  async copyFiles(parts: readonly CopyingPart[]): Promise<void> {
    const allCopies = parts.flatMap((part) => part.copies);
    const totals = { totalCount: allCopies.length, totalBytes: sumSizes(allCopies) };
    let countBefore = 0;
    let bytesBefore = 0;
    for (const part of parts) {
      if (this.isStopped) {
        this.notCopiedAfterStopCount += part.copies.length;
        continue;
      }
      const partStart = { countBefore, bytesBefore };
      await this.copyPart(part, ({ freeBytes, ...copying }) =>
        this.progress.note({
          ...copying,
          kind: this.kind,
          sourceLibraryId: part.source.id,
          targetLibraryId: part.target.id,
          copiedCount: partStart.countBefore + copying.copiedCount,
          copiedBytes: partStart.bytesBefore + copying.copiedBytes,
          ...totals,
          targetFreeBytes: freeBytes,
        }),
      );
      countBefore += part.copies.length;
      bytesBefore += sumSizes(part.copies);
    }
  }

  /** Deletes files from a library, named by their paths in it. */
  async deleteFiles(library: Mp3Library, relativePaths: readonly string[]): Promise<void> {
    if (relativePaths.length === 0 || this.isStopped) {
      return;
    }
    try {
      this.noteNotDeleted(library, await library.content.removeFiles(relativePaths));
    } catch (error) {
      this.noteFailure(new PlainFailure(`${writeName(library)}: ${describeFailure(error)}`));
    }
  }

  /** Deletes files from a library that another one has now, as they are moved there. */
  async removeMovedFiles(library: Mp3Library, files: readonly AlbumFile[]): Promise<void> {
    let notDeletedCount = 0;
    for (const file of files) {
      const isRemoved = await library.content.removeMovedFile(file).catch(() => false);
      notDeletedCount += isRemoved ? 0 : 1;
    }
    this.noteNotDeleted(library, notDeletedCount);
  }

  /** Notes that files aren't copied to a library, as another file has the place they would get. */
  noteLeftOut(target: Mp3Library, count: number): void {
    if (count > 0) {
      this.failureReasons.push(
        `${writeFileCount(count)} not copied: the name is taken in ${writeName(target)}.`,
      );
    }
  }

  private noteNotDeleted(library: Mp3Library, count: number): void {
    if (count > 0) {
      this.failureReasons.push(
        `${writeFileCount(count)} couldn't be deleted from ${writeName(library)}.`,
      );
    }
  }

  /** Copies the files of one part, until all are copied or one can't be. */
  private async copyPart(
    { source, target, copies, onFileCopied }: CopyingPart,
    onProgress: (copying: CopyingReport) => void,
  ): Promise<void> {
    if (copies.length === 0) {
      return;
    }
    if (!(await source.content.isConnected())) {
      this.failureReasons.push(describeDisconnected(source, copies.length));
      return;
    }
    const files = copies.map(({ file, targetRelativePath }) => ({
      ...file,
      sourceLibraryId: source.id,
      sourceRelativePath: file.relativePath,
      relativePath: targetRelativePath,
      tags: file,
      open: (stopSignal?: AbortSignal) => source.content.openFile(file.relativePath, stopSignal),
      original: file,
    }));
    try {
      await target.content.copyFilesIn(files, {
        isSourceConnected: () => source.content.isConnected(),
        stopSignal: AbortSignal.any(this.stopSignals),
        onProgress,
        onFileCopied: async (file) => {
          target.content.noteFileArrived(file);
          await onFileCopied?.(file.original);
        },
      });
    } catch (error) {
      if (error instanceof CopyingStopped && error.obstacle === "stoppedByUser") {
        this.notCopiedAfterStopCount += error.notCopiedCount;
      } else {
        this.noteFailure(
          error instanceof CopyingStopped ? describeStoppedCopying(error, source, target) : error,
        );
      }
    }
  }
}

/** Says that the user stopped a transfer, and how many files weren't copied for that. */
function describeStop(notCopiedCount: number): string {
  return notCopiedCount > 0 ? `Stopped: ${writeFileCount(notCopiedCount)} not copied.` : "Stopped.";
}

function sumSizes(copies: readonly PlannedCopy[]): number {
  return copies.reduce((sizeBytes, { file }) => sizeBytes + file.sizeBytes, 0);
}

/** Says in plain words why a copying between two libraries stopped, and how many files were not copied. */
function describeStoppedCopying(
  { obstacle, fileName, detail, notCopiedCount }: CopyingStopped,
  source: Mp3Library,
  target: Mp3Library,
): PlainFailure {
  const notCopied = `${writeFileCount(notCopiedCount)} not copied`;
  switch (obstacle) {
    case "stoppedByUser":
      return new PlainFailure(describeStop(notCopiedCount));
    case "noRoom":
      return new PlainFailure(`Not enough free space in ${writeName(target)}: ${notCopied}.`);
    case "targetDisconnected":
      return new PlainFailure(describeDisconnected(target, notCopiedCount));
    case "sourceDisconnected":
      return new PlainFailure(describeDisconnected(source, notCopiedCount));
    case "fileFailed":
      return new PlainFailure(
        `"${isolateLeftToRight(fileName)}" couldn't be copied (${detail}): ${notCopied}.`,
      );
  }
}

function describeDisconnected(library: Mp3Library, notCopiedCount: number): string {
  return `${writeName(library)} was disconnected: ${writeFileCount(notCopiedCount)} not copied.`;
}

/** Writes a library's name inside a line, apart from the words around it. */
function writeName(library: Mp3Library): string {
  return isolateDirection(library.getStatus().name);
}
