import { describe, expect, it } from "vitest";
import { isMp3FileStart } from "./sound-file-format";

function bytesOf(...bytes: number[]): Uint8Array {
  return new Uint8Array(bytes);
}

describe("isMp3FileStart", () => {
  it("accepts a file that starts with MP3 tags (ID3)", () => {
    expect(isMp3FileStart(bytesOf(0x49, 0x44, 0x33, 0x04))).toBe(true);
  });

  it("accepts a file that starts with a layer III sound frame, of each MPEG version", () => {
    expect(isMp3FileStart(bytesOf(0xff, 0xfb, 0x90, 0x64))).toBe(true);
    expect(isMp3FileStart(bytesOf(0xff, 0xfa, 0x90, 0x64))).toBe(true);
    expect(isMp3FileStart(bytesOf(0xff, 0xf3, 0x84, 0xc4))).toBe(true);
    expect(isMp3FileStart(bytesOf(0xff, 0xe3, 0x84, 0xc4))).toBe(true);
  });

  it("refuses AAC sound, whose frames start much alike", () => {
    expect(isMp3FileStart(bytesOf(0xff, 0xf1, 0x50, 0x80))).toBe(false);
    expect(isMp3FileStart(bytesOf(0xff, 0xf9, 0x50, 0x80))).toBe(false);
  });

  it("refuses a frame of an MPEG version that doesn't exist, or of another layer", () => {
    expect(isMp3FileStart(bytesOf(0xff, 0xeb, 0x90, 0x64))).toBe(false);
    expect(isMp3FileStart(bytesOf(0xff, 0xfd, 0x90, 0x64))).toBe(false);
  });

  it("refuses other kinds of file", () => {
    const m4aStart = bytesOf(0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70);
    const oggStart = bytesOf(0x4f, 0x67, 0x67, 0x53);
    const webmStart = bytesOf(0x1a, 0x45, 0xdf, 0xa3);
    const pageStart = new TextEncoder().encode("<!DOCTYPE html>");
    for (const firstBytes of [m4aStart, oggStart, webmStart, pageStart]) {
      expect(isMp3FileStart(firstBytes)).toBe(false);
    }
  });

  it("refuses a file shorter than the bytes it needs", () => {
    expect(isMp3FileStart(bytesOf(0x49, 0x44, 0x33))).toBe(false);
    expect(isMp3FileStart(bytesOf())).toBe(false);
  });
});
