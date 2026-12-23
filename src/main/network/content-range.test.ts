import { describe, expect, it } from "vitest";
import { isRestOfFile } from "./content-range";

describe("isRestOfFile", () => {
  it("accepts the rest of the same file, from the byte asked for to its end", () => {
    expect(isRestOfFile("bytes 1000-4999/5000", 1000, 5000)).toBe(true);
  });

  it("refuses a part that starts or ends elsewhere", () => {
    expect(isRestOfFile("bytes 0-4999/5000", 1000, 5000)).toBe(false);
    expect(isRestOfFile("bytes 1000-2999/5000", 1000, 5000)).toBe(false);
  });

  it("refuses a file of another length, or of none told", () => {
    expect(isRestOfFile("bytes 1000-5999/6000", 1000, 5000)).toBe(false);
    expect(isRestOfFile("bytes 1000-4999/*", 1000, 5000)).toBe(false);
    expect(isRestOfFile(null, 1000, 5000)).toBe(false);
  });
});
