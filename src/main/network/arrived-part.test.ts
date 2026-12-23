import { describe, expect, it } from "vitest";
import { DifferentFileError, skipKnownBytes } from "./arrived-part";

const FILE = Buffer.from("0123456789abcdefghij");

/** Passes a content through `skipKnownBytes` in chunks; returns what came out, and when it was found the same. */
async function readRest(
  content: Buffer,
  knownBytes: Buffer,
  chunkBytes: number,
): Promise<{ rest: string; sameCount: number }> {
  let sameCount = 0;
  const chunks: Buffer[] = [];
  const passedOn = skipKnownBytes(splitUp(content, chunkBytes), knownBytes, () => sameCount++);
  for await (const chunk of passedOn) {
    chunks.push(chunk);
  }
  return { rest: Buffer.concat(chunks).toString(), sameCount };
}

async function* splitUp(content: Buffer, chunkBytes: number): AsyncGenerator<Buffer> {
  for (let start = 0; start < content.length; start += chunkBytes) {
    yield await Promise.resolve(content.subarray(start, start + chunkBytes));
  }
}

describe("skipKnownBytes", () => {
  it("passes on what follows the known bytes, however they are split up", async () => {
    for (const chunkBytes of [1, 3, 5, 7, 100]) {
      const result = await readRest(FILE.subarray(5), FILE.subarray(5, 12), chunkBytes);
      expect(result).toEqual({ rest: "cdefghij", sameCount: 1 });
    }
  });

  it("fails before passing anything on where the known bytes differ", async () => {
    const reading = readRest(FILE.subarray(5), Buffer.from("56X"), 100);
    await expect(reading).rejects.toBeInstanceOf(DifferentFileError);
  });
});
