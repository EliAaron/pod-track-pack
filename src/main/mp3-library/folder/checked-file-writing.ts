import { createHash, type Hash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, open, rename, rm, stat, utimes } from "node:fs/promises";
import { dirname } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { OpenedFile } from "../../files/opened-file";
import { UNFINISHED_FILE_SUFFIXES } from "./unfinished-files";

/**
 * Writes a file under a temporary name (into a folder that is made where it isn't there), makes sure that
 * what was written has reached the drive and is the whole file, and only then gives it its name (replacing a
 * file of that name). A writing that fails leaves no file behind; one that is cut off is removed when the
 * library is next found (see `removeUnfinishedFiles`).
 */
export async function writeFileChecked(
  source: OpenedFile,
  targetPath: string,
  { onWrittenBytes, stopSignal }: WritingOptions,
): Promise<void> {
  const unfinishedFilePath = `${targetPath}${UNFINISHED_FILE_SUFFIXES.copy}`;
  await mkdir(dirname(targetPath), { recursive: true });
  try {
    const hash = source.md5 === null ? null : createHash("md5");
    await writeContent(source, unfinishedFilePath, { hash, onWrittenBytes, stopSignal });
    await writeThroughToDrive(unfinishedFilePath);
    const { size } = await stat(unfinishedFilePath);
    if (size !== source.sizeBytes) {
      throw new Error(`The copy has ${size} bytes of ${source.sizeBytes}.`);
    }
    if (hash !== null && hash.digest("hex") !== source.md5) {
      throw new Error("The copy isn't the same as the file.");
    }
    await rename(unfinishedFilePath, targetPath);
  } catch (error) {
    await rm(unfinishedFilePath, { force: true }).catch(() => undefined);
    throw error;
  }
}

/** How a file is written, and who follows that. */
interface WritingOptions {
  /** Told how much of the file is written, as it goes. */
  onWrittenBytes: (writtenBytes: number) => void;
  /** Ends the writing early: it then fails. */
  stopSignal?: AbortSignal;
}

/** Who takes in what is written of a file. */
interface ContentFollowers extends WritingOptions {
  /** Takes in what is written; null where no checksum is wanted. */
  hash: Hash | null;
}

/**
 * Writes a file's content part by part (replacing a file of the target's name), telling how much is written
 * as it goes. The new file keeps the time the file was last written, as Windows' own copying does.
 */
async function writeContent(
  source: OpenedFile,
  targetPath: string,
  { hash, onWrittenBytes, stopSignal }: ContentFollowers,
): Promise<void> {
  let writtenBytes = 0;
  const progressCounter = new Transform({
    transform(chunk: Buffer, _encoding, passOn) {
      hash?.update(chunk);
      writtenBytes += chunk.length;
      onWrittenBytes(writtenBytes);
      passOn(null, chunk);
    },
  });
  await pipeline(source.read(stopSignal), progressCounter, createWriteStream(targetPath), {
    signal: stopSignal,
  });
  await utimes(targetPath, new Date(), new Date(source.modifiedAtMilliseconds));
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
