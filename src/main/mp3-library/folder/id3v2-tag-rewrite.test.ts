import { describe, expect, it } from "vitest";
import {
  ALBUM_FRAME_ID,
  isId3v1TagStart,
  readId3v2TagLength,
  rewriteId3v2TextFrames,
  TITLE_FRAME_ID,
} from "./id3v2-tag-rewrite";

// Tags written byte by byte, as the ID3v2.3 and ID3v2.4 standards lay them out

const HEADER_BYTES = 10;

function ascii(text: string): number[] {
  return Array.from(text, (character) => character.charCodeAt(0));
}

function syncsafe(value: number): number[] {
  return [(value >> 21) & 0x7f, (value >> 14) & 0x7f, (value >> 7) & 0x7f, value & 0x7f];
}

function bigEndian(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/** A frame of version 2.3 (its size a plain integer) or 2.4 (its size synchsafe). */
function frame(majorVersion: 3 | 4, id: string, body: number[]): number[] {
  const size = majorVersion === 4 ? syncsafe(body.length) : bigEndian(body.length);
  return [...ascii(id), ...size, 0, 0, ...body];
}

function latin1Text(text: string): number[] {
  return [0, ...ascii(text), 0];
}

function utf16Text(text: string): number[] {
  const codeUnits = text.split("").flatMap((unit) => {
    const value = unit.charCodeAt(0);
    return [value & 0xff, value >> 8];
  });
  return [1, 0xff, 0xfe, ...codeUnits, 0, 0];
}

function utf8Text(text: string): number[] {
  return [3, ...new TextEncoder().encode(text), 0];
}

/** A whole tag: its header, its frames, and as many zeros of free room after them. */
function tag(majorVersion: number, frames: number[][], freeBytes: number, flags = 0): Uint8Array {
  const framesBytes = frames.flat();
  return Uint8Array.of(
    ...ascii("ID3"),
    majorVersion,
    0,
    flags,
    ...syncsafe(framesBytes.length + freeBytes),
    ...framesBytes,
    ...Array<number>(freeBytes).fill(0),
  );
}

/** The same tag as `tag`, its free room making up the length of another. */
function tagAsLongAs(length: number, majorVersion: 3 | 4, frames: number[][]): Uint8Array {
  return tag(majorVersion, frames, length - HEADER_BYTES - frames.flat().length);
}

const ARTIST_FRAME = frame(3, "TPE1", latin1Text("Gadi Taub"));

describe("rewriteId3v2TextFrames", () => {
  it("gives the title and album new texts in place, keeping the other frames and the tag's length", () => {
    const oldTag = tag(
      3,
      [
        frame(3, TITLE_FRAME_ID, latin1Text("Old title")),
        ARTIST_FRAME,
        frame(3, ALBUM_FRAME_ID, latin1Text("Old album")),
      ],
      200,
    );

    const newTag = rewriteId3v2TextFrames(oldTag, {
      [TITLE_FRAME_ID]: "19.12 New title",
      [ALBUM_FRAME_ID]: "שומר סף",
    });

    expect(newTag).toEqual(
      tagAsLongAs(oldTag.length, 3, [
        frame(3, TITLE_FRAME_ID, latin1Text("19.12 New title")),
        ARTIST_FRAME,
        frame(3, ALBUM_FRAME_ID, utf16Text("שומר סף")),
      ]),
    );
  });

  it("writes text that is not plain ASCII as UTF-8, with synchsafe sizes, in version 2.4", () => {
    const oldTag = tag(4, [frame(4, TITLE_FRAME_ID, latin1Text("Old title"))], 100);

    const newTag = rewriteId3v2TextFrames(oldTag, { [TITLE_FRAME_ID]: "הפטריוטים" });

    expect(newTag).toEqual(
      tagAsLongAs(oldTag.length, 4, [frame(4, TITLE_FRAME_ID, utf8Text("הפטריוטים"))]),
    );
  });

  it("adds a frame the tag doesn't have, and removes one whose new text is empty", () => {
    const oldTag = tag(3, [frame(3, ALBUM_FRAME_ID, latin1Text("Old album")), ARTIST_FRAME], 100);

    const newTag = rewriteId3v2TextFrames(oldTag, {
      [ALBUM_FRAME_ID]: "",
      [TITLE_FRAME_ID]: "A title",
    });

    expect(newTag).toEqual(
      tagAsLongAs(oldTag.length, 3, [
        ARTIST_FRAME,
        frame(3, TITLE_FRAME_ID, latin1Text("A title")),
      ]),
    );
  });

  it("gives nothing where the new frames take more room than the tag has", () => {
    const oldTag = tag(3, [frame(3, TITLE_FRAME_ID, latin1Text("Short"))], 4);

    expect(rewriteId3v2TextFrames(oldTag, { [TITLE_FRAME_ID]: "A much longer title" })).toBeNull();
  });

  it("leaves alone tags of other versions, and unsynchronised ones, or with an extended header or a footer", () => {
    const frames = [frame(3, TITLE_FRAME_ID, latin1Text("Title"))];
    const texts = { [TITLE_FRAME_ID]: "New" };

    expect(rewriteId3v2TextFrames(tag(2, frames, 100), texts)).toBeNull();
    for (const flag of [0x80, 0x40, 0x10]) {
      expect(rewriteId3v2TextFrames(tag(3, frames, 100, flag), texts)).toBeNull();
    }
  });

  it("leaves alone a tag whose frames can't be read", () => {
    const texts = { [TITLE_FRAME_ID]: "New" };
    const strayByteAfterFrames = tag(3, [frame(3, TITLE_FRAME_ID, latin1Text("Title"))], 50);
    strayByteAfterFrames[strayByteAfterFrames.length - 5] = 7;
    const framePastTheEnd = tag(3, [[...ascii(TITLE_FRAME_ID), ...bigEndian(500), 0, 0, 1, 2]], 20);
    const notAFrameId = tag(3, [frame(3, "ti t", latin1Text("Title"))], 50);

    expect(rewriteId3v2TextFrames(strayByteAfterFrames, texts)).toBeNull();
    expect(rewriteId3v2TextFrames(framePastTheEnd, texts)).toBeNull();
    expect(rewriteId3v2TextFrames(notAFrameId, texts)).toBeNull();
  });

  it("gives nothing for bytes that are not one whole tag", () => {
    const wholeTag = tag(3, [frame(3, TITLE_FRAME_ID, latin1Text("Title"))], 50);

    expect(
      rewriteId3v2TextFrames(wholeTag.subarray(0, 30), { [TITLE_FRAME_ID]: "New" }),
    ).toBeNull();
  });
});

describe("readId3v2TagLength", () => {
  it("reads the whole tag's length, its header included, from a file's first bytes", () => {
    const wholeTag = tag(3, [frame(3, TITLE_FRAME_ID, latin1Text("Title"))], 4096);

    expect(readId3v2TagLength(wholeTag.subarray(0, HEADER_BYTES))).toBe(wholeTag.length);
  });

  it("gives nothing for a file that doesn't start with an ID3v2 tag", () => {
    expect(readId3v2TagLength(Uint8Array.of(0xff, 0xfb, 0x90, 0x64, 0, 0, 0, 0, 0, 0))).toBeNull();
    expect(readId3v2TagLength(Uint8Array.of(...ascii("ID3")))).toBeNull();
  });
});

describe("isId3v1TagStart", () => {
  it("tells the start of an ID3v1 tag", () => {
    expect(isId3v1TagStart(Uint8Array.of(...ascii("TAG"), ...ascii("Title")))).toBe(true);
    expect(isId3v1TagStart(Uint8Array.of(0xff, 0xfb, 0x90))).toBe(false);
  });
});
