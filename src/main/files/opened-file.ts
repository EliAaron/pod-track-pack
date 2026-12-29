import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

/** How much of a file is read at a time. */
const READ_CHUNK_BYTES = 1024 * 1024;

/** A file that is about to be read as a whole, e.g. to be copied: on the computer, or anywhere else. */
export interface OpenedFile {
  sizeBytes: number;
  /** When it was last written. */
  modifiedAtMilliseconds: number;
  /**
   * Its MD5 checksum in hexadecimal digits, where that is told without reading the file: what was read of it
   * has to have the same. Null where it isn't told.
   */
  md5: string | null;
  /**
   * Reads its content, from its first byte to its last.
   *
   * @param stopSignal Ends the reading early: it then fails.
   */
  read(stopSignal?: AbortSignal): AsyncIterable<Buffer>;
}

/** Opens a file on the computer (or on a drive connected to it); returns null when it isn't there. */
export async function openLocalFile(path: string): Promise<OpenedFile | null> {
  try {
    const { size, mtimeMs } = await stat(path);
    return {
      sizeBytes: size,
      modifiedAtMilliseconds: mtimeMs,
      md5: null,
      read: (stopSignal) =>
        createReadStream(path, { highWaterMark: READ_CHUNK_BYTES, signal: stopSignal }),
    };
  } catch {
    return null;
  }
}
