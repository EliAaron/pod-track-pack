import { open, readFile, rm, stat, writeFile } from "node:fs/promises";
import { z } from "zod";

// What an interrupted download left of its file, by which the next one can carry on from it: the file
// itself, and a small record beside it of what it is a part of.

/** How much before the end of what is there is asked for again, to see that it is the same file. */
const COMPARED_BYTES = 64 * 1024;

/** What the record beside a file is called, after the file's own name. */
const RECORD_FILE_SUFFIX = ".arrival.json";

/** What a file is, as its host told when it began to arrive. */
interface ArrivalRecord {
  /** The address that was asked for. */
  requestedUrl: string;
  /** The address that gave the file, after redirects. */
  fileUrl: string;
  contentType: string | null;
  totalBytes: number;
}

const arrivalRecordSchema: z.ZodType<ArrivalRecord, unknown> = z.object({
  requestedUrl: z.string(),
  fileUrl: z.string(),
  contentType: z.string().nullable(),
  totalBytes: z.number().int().positive(),
});

/** What is there of a file that didn't arrive in full. */
export interface ArrivedPart {
  record: ArrivalRecord;
  sizeBytes: number;
  /** The last bytes that are there (all of them, of a small part). */
  lastBytes: Buffer;
}

/** The rest of a file doesn't go on from what is there: the host gives another file by now. */
export class DifferentFileError extends Error {}

/**
 * Reads what an earlier download of an address left in a file; null where there is nothing to carry on
 * from (nothing arrived, or it isn't known what it is a part of).
 */
export async function readArrivedPart(
  filePath: string,
  requestedUrl: string,
): Promise<ArrivedPart | null> {
  try {
    const record = arrivalRecordSchema.parse(
      JSON.parse(await readFile(toRecordFilePath(filePath), "utf-8")),
    );
    const { size: sizeBytes } = await stat(filePath);
    if (record.requestedUrl !== requestedUrl || sizeBytes === 0 || sizeBytes > record.totalBytes) {
      return null;
    }
    return { record, sizeBytes, lastBytes: await readLastBytes(filePath, sizeBytes) };
  } catch {
    // No record or file, or one that can't be read: the download starts over
    return null;
  }
}

/** Keeps the record of a file that begins to arrive. */
export function keepArrivalRecord(filePath: string, record: ArrivalRecord): Promise<void> {
  return writeFile(toRecordFilePath(filePath), JSON.stringify(record), "utf-8");
}

/** Removes what is there of a file, and its record. */
export async function removeArrivedPart(filePath: string): Promise<void> {
  await rm(filePath, { force: true });
  await rm(toRecordFilePath(filePath), { force: true });
}

/**
 * Passes on what follows the known bytes a content begins with, once they turned out the same (`onSame`
 * is called then); fails with `DifferentFileError` where they are others.
 */
export async function* skipKnownBytes(
  content: AsyncIterable<Buffer>,
  knownBytes: Buffer,
  onSame: () => void,
): AsyncGenerator<Buffer> {
  let comparedBytes = 0;
  for await (const chunk of content) {
    const comparedPart = chunk.subarray(0, knownBytes.length - comparedBytes);
    const knownPart = knownBytes.subarray(comparedBytes, comparedBytes + comparedPart.length);
    if (!comparedPart.equals(knownPart)) {
      throw new DifferentFileError("The rest of the file doesn't go on from what is there.");
    }
    const isCompared = comparedBytes === knownBytes.length;
    comparedBytes += comparedPart.length;
    if (!isCompared && comparedBytes === knownBytes.length) {
      onSame();
    }
    if (chunk.length > comparedPart.length) {
      yield chunk.subarray(comparedPart.length);
    }
  }
}

async function readLastBytes(filePath: string, sizeBytes: number): Promise<Buffer> {
  const byteCount = Math.min(COMPARED_BYTES, sizeBytes);
  const file = await open(filePath, "r");
  try {
    const { buffer, bytesRead } = await file.read(
      Buffer.alloc(byteCount),
      0,
      byteCount,
      sizeBytes - byteCount,
    );
    return buffer.subarray(0, bytesRead);
  } finally {
    await file.close();
  }
}

function toRecordFilePath(filePath: string): string {
  return `${filePath}${RECORD_FILE_SUFFIX}`;
}
