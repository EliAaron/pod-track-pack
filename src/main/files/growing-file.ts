import { open, stat, type FileHandle } from "node:fs/promises";
import { Readable } from "node:stream";
import { setTimeout as wait } from "node:timers/promises";

// Reading a file while it is still being written (e.g. converting a download as it arrives).

/** How often a file being written is looked at again for more of it. */
const LOOK_AGAIN_MILLISECONDS = 200;

/** How much is read from a file at a time. */
const READ_CHUNK_BYTES = 256 * 1024;

/** A file that is still being written, by this app or by another program. */
export interface GrowingFile {
  readonly filePath: string;
  /**
   * Resolves once the file is complete; rejects when its writing fails (what was read of it is then of
   * no use).
   */
  readonly completion: Promise<void>;
}

/** Options of reading a growing file. */
interface GrowingFileReading {
  /** Stops the reading: the stream then fails. */
  signal: AbortSignal;
  /** Called after each part read, with how many bytes were read so far. */
  onBytesRead?: (readBytes: number) => void;
}

/**
 * Reads a file while it is still being written: what is there, then more as it comes, until it is
 * complete. The file needn't be there yet. The stream fails when the writing fails, when the file gets
 * shorter (written again from its start), or when the signal stops it. The writer may rename the file
 * meanwhile: it is read through the handle opened on it, which doesn't keep a file from being renamed.
 */
export function readGrowingFile(file: GrowingFile, reading: GrowingFileReading): Readable {
  return Readable.from(readChunks(file, reading), { objectMode: false });
}

/**
 * Waits until a file being written holds at least a number of bytes, or is complete; returns how many it
 * holds then (0 when it isn't there). Fails when its writing fails, or when the signal stops it.
 */
export async function waitForGrowingFileSize(
  file: GrowingFile,
  minimumBytes: number,
  signal: AbortSignal,
): Promise<number> {
  const writing = followWriting(file.completion);
  for (;;) {
    requireWritingGoingOn(writing.state);
    const wasComplete = writing.state.isComplete;
    const sizeBytes = await readFileSize(file.filePath);
    if (sizeBytes >= minimumBytes || wasComplete) {
      return sizeBytes;
    }
    await waitForMore(writing.settled, signal);
  }
}

/** Reads a file's first bytes: as many as asked for, fewer when it holds fewer (so far). */
export async function readFileStart(filePath: string, byteCount: number): Promise<Buffer> {
  const handle = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(byteCount);
    const { bytesRead } = await handle.read(buffer, 0, byteCount, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

/** Where a file's writing stands, as followed from its completion. */
interface WritingState {
  isComplete: boolean;
  /** Set once the writing has failed. */
  failure: { reason: unknown } | null;
}

/** Follows a file's completion: its state, and a promise that settles (never failing) with it. */
function followWriting(completion: Promise<void>): { state: WritingState; settled: Promise<void> } {
  const state: WritingState = { isComplete: false, failure: null };
  const settled = completion.then(
    () => {
      state.isComplete = true;
    },
    (reason: unknown) => {
      state.failure = { reason };
    },
  );
  return { state, settled };
}

/** The parts of a growing file, in order, as they come. */
async function* readChunks(file: GrowingFile, reading: GrowingFileReading): AsyncGenerator<Buffer> {
  const writing = followWriting(file.completion);
  const handle = await openWhenThere(file.filePath, writing, reading.signal);
  try {
    let readBytes = 0;
    for (;;) {
      requireWritingGoingOn(writing.state);
      // Noted before reading: a completion that comes after this read is seen by the next one
      const wasComplete = writing.state.isComplete;
      const chunk = await readChunk(handle, readBytes);
      if (chunk.length > 0) {
        readBytes += chunk.length;
        reading.onBytesRead?.(readBytes);
        yield chunk;
      } else if (wasComplete) {
        return;
      } else {
        await requireNotShorter(handle, readBytes);
        await waitForMore(writing.settled, reading.signal);
      }
    }
  } finally {
    await handle.close();
  }
}

/** Opens the file for reading once it is there; fails when its writing ends without it being there. */
async function openWhenThere(
  filePath: string,
  writing: ReturnType<typeof followWriting>,
  signal: AbortSignal,
): Promise<FileHandle> {
  for (;;) {
    requireWritingGoingOn(writing.state);
    const wasComplete = writing.state.isComplete;
    try {
      return await open(filePath, "r");
    } catch (error) {
      if (readErrorCode(error) !== "ENOENT" || wasComplete) {
        throw error;
      }
    }
    await waitForMore(writing.settled, signal);
  }
}

async function readChunk(handle: FileHandle, position: number): Promise<Buffer> {
  const buffer = Buffer.allocUnsafe(READ_CHUNK_BYTES);
  const { bytesRead } = await handle.read(buffer, 0, READ_CHUNK_BYTES, position);
  return buffer.subarray(0, bytesRead);
}

/** Fails when the file holds less than was read of it: it is being written again from its start. */
async function requireNotShorter(handle: FileHandle, readBytes: number): Promise<void> {
  const { size } = await handle.stat();
  if (size < readBytes) {
    throw new Error("The file got shorter while it was read: it is being written again.");
  }
}

/** Fails with the writing's own failure once it has failed. */
function requireWritingGoingOn(state: WritingState): void {
  if (state.failure) {
    throw state.failure.reason;
  }
}

/** Waits a moment for more of the file, or less where its writing ends meanwhile. */
async function waitForMore(settled: Promise<void>, signal: AbortSignal): Promise<void> {
  await Promise.race([wait(LOOK_AGAIN_MILLISECONDS, undefined, { signal }), settled]);
}

/** Returns a file's size; 0 while it isn't there. */
async function readFileSize(filePath: string): Promise<number> {
  try {
    return (await stat(filePath)).size;
  } catch (error) {
    if (readErrorCode(error) === "ENOENT") {
      return 0;
    }
    throw error;
  }
}

/** Returns the code of a file system error (e.g. "ENOENT"); empty for any other error. */
function readErrorCode(error: unknown): string {
  return (error as NodeJS.ErrnoException | undefined)?.code ?? "";
}
