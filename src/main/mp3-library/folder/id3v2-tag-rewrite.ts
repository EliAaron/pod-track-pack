// Gives text frames of an ID3v2 tag (versions 2.3 and 2.4) new texts in place: the tag keeps its size,
// using the room left free inside it, so the sound after it doesn't move and only the tag is written.

/** The bytes of an ID3v2 tag's header. */
export const ID3V2_HEADER_BYTES = 10;

/** The bytes of an ID3v1 tag, which a file ends with where it has one. */
export const ID3V1_TAG_BYTES = 128;

/** The id of the frame that holds the title. */
export const TITLE_FRAME_ID = "TIT2";

/** The id of the frame that holds the album. */
export const ALBUM_FRAME_ID = "TALB";

/** The bytes of a frame's header in versions 2.3 and 2.4. */
const FRAME_HEADER_BYTES = 10;

/** The tag's flags this leaves a tag alone with: unsynchronised, an extended header, a footer. */
const UNREWRITTEN_TAG_FLAGS = 0x80 | 0x40 | 0x10;

/** Text encodings of text frames, by ID3v2's numbers. */
const LATIN1_ENCODING = 0;
const UTF16_WITH_BOM_ENCODING = 1;
const UTF8_ENCODING = 3;

/** The versions of ID3v2 whose tags this rewrites (2.3 and 2.4), by their major number. */
type MajorVersion = 3 | 4;

/** New texts of text frames by the frames' ids (e.g. `TITLE_FRAME_ID`); an empty text removes the frame. */
export type TextFrameTexts = Readonly<Record<string, string>>;

/**
 * Returns the length of the whole ID3v2 tag (its header included) that a file's first bytes start;
 * null where they start none.
 */
export function readId3v2TagLength(fileStart: Uint8Array): number | null {
  if (fileStart.length < ID3V2_HEADER_BYTES || !startsWithText(fileStart, "ID3")) {
    return null;
  }
  const size = readSyncsafeInteger(fileStart, 6);
  return size === null ? null : ID3V2_HEADER_BYTES + size;
}

/** Returns true when the last bytes of a file (the start of its last `ID3V1_TAG_BYTES`) start an ID3v1 tag. */
export function isId3v1TagStart(bytes: Uint8Array): boolean {
  return startsWithText(bytes, "TAG");
}

/**
 * Returns a whole ID3v2 tag with some text frames given new texts (a frame missing is added), as long as
 * before, so it can be written over the old one; null where that can't be done: the frames take more
 * room than the tag has, or the tag is of a form this leaves alone (a version other than 2.3 and 2.4,
 * unsynchronised, with an extended header or a footer, or with frames that can't be read).
 */
export function rewriteId3v2TextFrames(tag: Uint8Array, texts: TextFrameTexts): Uint8Array | null {
  const majorVersion = readRewritableVersion(tag);
  const frames = majorVersion === null ? null : readFrames(tag, majorVersion);
  if (majorVersion === null || frames === null) {
    return null;
  }
  const framesBytes = joinBytes(replaceTextFrames(frames, texts, majorVersion));
  if (ID3V2_HEADER_BYTES + framesBytes.length > tag.length) {
    return null;
  }
  // The rest stays zeros: the tag's free room
  const rewrittenTag = new Uint8Array(tag.length);
  rewrittenTag.set(tag.subarray(0, ID3V2_HEADER_BYTES));
  rewrittenTag.set(framesBytes, ID3V2_HEADER_BYTES);
  return rewrittenTag;
}

/** Returns the tag's major version where this rewrites a tag of its form; null otherwise. */
function readRewritableVersion(tag: Uint8Array): MajorVersion | null {
  const majorVersion = tag[3];
  const flags = tag[5] ?? 0;
  const isRewritable =
    readId3v2TagLength(tag) === tag.length &&
    (majorVersion === 3 || majorVersion === 4) &&
    (flags & UNREWRITTEN_TAG_FLAGS) === 0;
  return isRewritable ? majorVersion : null;
}

/** One frame of a tag: its id, and its whole bytes (its header included). */
interface Frame {
  id: string;
  bytes: Uint8Array;
}

/**
 * Reads a tag's frames, in their order; null where they can't be read: a frame's id or size is not one,
 * or something other than free room (zeros) follows the frames.
 */
function readFrames(tag: Uint8Array, majorVersion: MajorVersion): Frame[] | null {
  const frames: Frame[] = [];
  let offset = ID3V2_HEADER_BYTES;
  while (offset + FRAME_HEADER_BYTES <= tag.length && tag[offset] !== 0) {
    const id = readFrameId(tag, offset);
    const bodyBytes =
      majorVersion === 4 ? readSyncsafeInteger(tag, offset + 4) : readInteger(tag, offset + 4);
    const frameEnd = offset + FRAME_HEADER_BYTES + (bodyBytes ?? 0);
    if (id === null || bodyBytes === null || frameEnd > tag.length) {
      return null;
    }
    frames.push({ id, bytes: tag.subarray(offset, frameEnd) });
    offset = frameEnd;
  }
  return tag.subarray(offset).every((byte) => byte === 0) ? frames : null;
}

/**
 * Returns the frames with the changed ones given their new texts, where the first of each was; one
 * missing is added at the end, and an empty text removes its frame.
 */
function replaceTextFrames(
  frames: readonly Frame[],
  texts: TextFrameTexts,
  majorVersion: MajorVersion,
): Uint8Array[] {
  const placedIds = new Set<string>();
  const placeTextFrame = (id: string): Uint8Array[] => {
    placedIds.add(id);
    const text = texts[id] ?? "";
    return text === "" ? [] : [createTextFrame(id, text, majorVersion)];
  };
  const keptAndChanged = frames.flatMap((frame) => {
    if (!Object.hasOwn(texts, frame.id)) {
      return [frame.bytes];
    }
    // A second frame of the same id (which the tag shouldn't have) goes
    return placedIds.has(frame.id) ? [] : placeTextFrame(frame.id);
  });
  const added = Object.keys(texts)
    .filter((id) => !placedIds.has(id))
    .flatMap(placeTextFrame);
  return [...keptAndChanged, ...added];
}

/**
 * Returns a text frame: plain ASCII as ISO-8859-1, any other text as UTF-16 with its byte order mark in
 * version 2.3 and as UTF-8 in version 2.4 (as ffmpeg writes them), ended by a null.
 */
function createTextFrame(id: string, text: string, majorVersion: MajorVersion): Uint8Array {
  const body = encodeText(text, majorVersion);
  const frame = new Uint8Array(FRAME_HEADER_BYTES + body.length);
  frame.set(encodeAscii(id), 0);
  frame.set(majorVersion === 4 ? writeSyncsafeInteger(body.length) : writeInteger(body.length), 4);
  // Two bytes of flags, none set
  frame.set(body, FRAME_HEADER_BYTES);
  return frame;
}

function encodeText(text: string, majorVersion: MajorVersion): Uint8Array {
  if (/^[\x20-\x7e]*$/.test(text)) {
    return Uint8Array.of(LATIN1_ENCODING, ...encodeAscii(text), 0);
  }
  if (majorVersion === 4) {
    return Uint8Array.of(UTF8_ENCODING, ...new TextEncoder().encode(text), 0);
  }
  // Little-endian, as the byte order mark (FF FE) says; split("") gives UTF-16's code units
  const utf16Bytes = text.split("").flatMap((codeUnit) => {
    const value = codeUnit.charCodeAt(0);
    return [value & 0xff, value >> 8];
  });
  return Uint8Array.of(UTF16_WITH_BOM_ENCODING, 0xff, 0xfe, ...utf16Bytes, 0, 0);
}

/** Returns a frame's id at an offset; null where the bytes there are not one (four letters or digits). */
function readFrameId(tag: Uint8Array, offset: number): string | null {
  const id = String.fromCharCode(...tag.subarray(offset, offset + 4));
  return /^[A-Z0-9]{4}$/.test(id) ? id : null;
}

/** Reads four bytes of a "synchsafe" integer (seven bits a byte); null where a byte's top bit is set. */
function readSyncsafeInteger(bytes: Uint8Array, offset: number): number | null {
  let value = 0;
  for (const byte of bytes.subarray(offset, offset + 4)) {
    if (byte > 0x7f) {
      return null;
    }
    value = value * 0x80 + byte;
  }
  return offset + 4 <= bytes.length ? value : null;
}

function writeSyncsafeInteger(value: number): Uint8Array {
  return Uint8Array.of(
    (value >> 21) & 0x7f,
    (value >> 14) & 0x7f,
    (value >> 7) & 0x7f,
    value & 0x7f,
  );
}

/** Reads four bytes of a big-endian integer; null where the bytes end before. */
function readInteger(bytes: Uint8Array, offset: number): number | null {
  if (offset + 4 > bytes.length) {
    return null;
  }
  return new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getUint32(0);
}

function writeInteger(value: number): Uint8Array {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value);
  return bytes;
}

function encodeAscii(text: string): Uint8Array {
  return Uint8Array.from(text, (character) => character.charCodeAt(0));
}

function startsWithText(bytes: Uint8Array, text: string): boolean {
  return text.split("").every((character, index) => bytes[index] === character.charCodeAt(0));
}

function joinBytes(parts: readonly Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}
