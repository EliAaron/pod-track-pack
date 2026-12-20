import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";

/** Returns a file's SHA-256 checksum as lower-case hexadecimal text. */
export async function calculateFileSha256(filePath: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(filePath), hash);
  return hash.digest("hex");
}

/**
 * Returns a file's checksum from a published list of checksums (one "checksum  file name" a line, as
 * `sha256sum` writes it), in lower case; undefined when the list doesn't have the file.
 */
export function findPublishedChecksum(checksumList: string, fileName: string): string | undefined {
  for (const line of checksumList.split(/\r?\n/)) {
    const [checksum, listedFileName] = line.trim().split(/\s+/);
    // A "*" before the name marks a file read as binary
    if (checksum !== undefined && listedFileName?.replace(/^\*/, "") === fileName) {
      return checksum.toLowerCase();
    }
  }
  return undefined;
}
