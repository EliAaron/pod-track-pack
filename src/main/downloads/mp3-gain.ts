// Changes the loudness of an MP3 file's sound without decoding and encoding it again, as MP3Gain does:
// every frame of an MP3 file carries a "global gain" for each of its parts, and raising it by one raises
// the sound by 1.5 dB. Nothing else of the file changes, so its quality stays exactly as it was.

/** How much one step of an MP3 frame's global gain changes the loudness. */
export const MP3_GAIN_STEP_DECIBELS = 1.5;

/** The bitrates (kilobits per second) of MPEG-1 Layer III frames, by the index in their header. */
const MPEG1_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];

/** The bitrates of MPEG-2 and MPEG-2.5 Layer III frames, by the index in their header. */
const MPEG2_BITRATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

/** The sample rates by the version bits of a frame's header (MPEG-2.5, reserved, MPEG-2, MPEG-1). */
const SAMPLE_RATES_BY_VERSION: readonly (readonly number[] | null)[] = [
  [11025, 12000, 8000],
  null,
  [22050, 24000, 16000],
  [44100, 48000, 32000],
];

const MPEG1_VERSION_BITS = 3;
const LAYER_3_BITS = 1;
const MONO_CHANNEL_MODE = 3;

/** How many bits a frame's side information takes per granule and channel, by MPEG version. */
const GRANULE_CHANNEL_BITS = { mpeg1: 59, mpeg2: 63 } as const;

/** Where the global gain sits within one granule and channel's side information, in bits. */
const GLOBAL_GAIN_BIT_OFFSET = 21;

const GLOBAL_GAIN_BITS = 8;
const LARGEST_GLOBAL_GAIN = 255;

/** One MP3 frame's header, read. */
interface FrameHeader {
  isMpeg1: boolean;
  isMono: boolean;
  /** True when a checksum follows the header (which changing the gain would make wrong). */
  hasChecksum: boolean;
  lengthBytes: number;
}

/** How changing an MP3 file's gain went. */
type GainChangeOutcome =
  /** The frames' gain was changed; `changedFrameCount` of them carried sound. */
  | { isChanged: true; changedFrameCount: number }
  /** Nothing was changed: the file is not of a kind whose gain can be changed this way. */
  | { isChanged: false; reason: "noFrames" | "checksums" };

/**
 * Changes the loudness of an MP3 file's sound, held in memory, by whole steps of 1.5 dB (negative steps
 * make it quieter). Changes the bytes in place. A file with checksums in its frames (rare) is left as it
 * is, as changing its gain would make them wrong.
 */
export function changeMp3Gain(fileBytes: Uint8Array, gainSteps: number): GainChangeOutcome {
  const frameOffsets = findFrameOffsets(fileBytes);
  if (frameOffsets.length === 0) {
    return { isChanged: false, reason: "noFrames" };
  }
  const headers = frameOffsets.map((offset) => readFrameHeader(fileBytes, offset));
  if (headers.some((header) => header?.hasChecksum)) {
    return { isChanged: false, reason: "checksums" };
  }
  let changedFrameCount = 0;
  frameOffsets.forEach((offset, index) => {
    const header = headers[index];
    if (header && changeFrameGain(fileBytes, offset, header, gainSteps)) {
      changedFrameCount++;
    }
  });
  return { isChanged: true, changedFrameCount };
}

/**
 * Returns the global gains of every granule and channel of every frame, in order: what `changeMp3Gain`
 * changes. For tests.
 */
export function readMp3GlobalGains(fileBytes: Uint8Array): number[] {
  return findFrameOffsets(fileBytes).flatMap((offset) => {
    const header = readFrameHeader(fileBytes, offset);
    return header === null
      ? []
      : listGlobalGainBitOffsets(offset, header).map((bitOffset) =>
          readBits(fileBytes, bitOffset, GLOBAL_GAIN_BITS),
        );
  });
}

/**
 * Finds where the frames of an MP3 file start: after an ID3v2 tag, each frame right after the one before;
 * where something else comes between frames, the next place where two frames follow each other.
 */
function findFrameOffsets(fileBytes: Uint8Array): number[] {
  const offsets: number[] = [];
  let offset = findSoundStart(fileBytes);
  while (offset + 4 <= fileBytes.length) {
    const header = readFrameHeader(fileBytes, offset);
    if (header !== null && offset + header.lengthBytes <= fileBytes.length) {
      offsets.push(offset);
      offset += header.lengthBytes;
    } else {
      const nextOffset = findNextFrame(fileBytes, offset + 1);
      if (nextOffset === null) {
        break;
      }
      offset = nextOffset;
    }
  }
  return offsets;
}

/** Returns where the sound starts: after the ID3v2 tag at the file's start, when there is one. */
function findSoundStart(fileBytes: Uint8Array): number {
  const hasId3Tag = fileBytes[0] === 0x49 && fileBytes[1] === 0x44 && fileBytes[2] === 0x33;
  if (!hasId3Tag || fileBytes.length < 10) {
    return 0;
  }
  // The tag's size is in 4 bytes of 7 bits each, after its 10 bytes of header (and a footer, if flagged)
  const tagSize =
    ((fileBytes[6] ?? 0) << 21) |
    ((fileBytes[7] ?? 0) << 14) |
    ((fileBytes[8] ?? 0) << 7) |
    (fileBytes[9] ?? 0);
  const hasFooter = ((fileBytes[5] ?? 0) & 0x10) !== 0;
  return 10 + tagSize + (hasFooter ? 10 : 0);
}

/**
 * Finds the next place from an offset where a frame starts that is followed by another frame (or by the
 * file's end), so a stray pair of bytes that only looks like a frame's start isn't taken for one.
 */
function findNextFrame(fileBytes: Uint8Array, fromOffset: number): number | null {
  for (let offset = fromOffset; offset + 4 <= fileBytes.length; offset++) {
    const header = readFrameHeader(fileBytes, offset);
    if (header === null) {
      continue;
    }
    const nextOffset = offset + header.lengthBytes;
    if (nextOffset === fileBytes.length || readFrameHeader(fileBytes, nextOffset) !== null) {
      return offset;
    }
  }
  return null;
}

/** Reads the header of a Layer III frame at an offset; null when no such frame starts there. */
function readFrameHeader(fileBytes: Uint8Array, offset: number): FrameHeader | null {
  const [first, second, third, fourth] = [0, 1, 2, 3].map((index) => fileBytes[offset + index]);
  if (first !== 0xff || second === undefined || third === undefined || fourth === undefined) {
    return null;
  }
  const versionBits = (second >> 3) & 3;
  const sampleRates = SAMPLE_RATES_BY_VERSION[versionBits];
  const isLayer3 = ((second >> 1) & 3) === LAYER_3_BITS;
  if ((second & 0xe0) !== 0xe0 || sampleRates === null || sampleRates === undefined || !isLayer3) {
    return null;
  }
  const isMpeg1 = versionBits === MPEG1_VERSION_BITS;
  const bitrateKilobitsPerSecond = (isMpeg1 ? MPEG1_BITRATES : MPEG2_BITRATES)[third >> 4];
  const sampleRateHertz = sampleRates[(third >> 2) & 3];
  if (!bitrateKilobitsPerSecond || sampleRateHertz === undefined) {
    // A free bitrate (0), a bad one (15), or a reserved sample rate
    return null;
  }
  const samplesFactor = isMpeg1 ? 144_000 : 72_000;
  const paddingBytes = (third >> 1) & 1;
  return {
    isMpeg1,
    isMono: fourth >> 6 === MONO_CHANNEL_MODE,
    hasChecksum: (second & 1) === 0,
    lengthBytes:
      Math.floor((samplesFactor * bitrateKilobitsPerSecond) / sampleRateHertz) + paddingBytes,
  };
}

/** Returns the bit offsets in the file of a frame's global gains: one per granule and channel. */
function listGlobalGainBitOffsets(frameOffset: number, header: FrameHeader): number[] {
  const channelCount = header.isMono ? 1 : 2;
  const sideInfoBitOffset = (frameOffset + 4 + (header.hasChecksum ? 2 : 0)) * 8;
  // Before the granules: where the frame's sound data begins, private bits, and (MPEG-1) shared scales
  const leadingBits = header.isMpeg1
    ? 9 + (header.isMono ? 5 : 3) + 4 * channelCount
    : 8 + (header.isMono ? 1 : 2);
  const granuleCount = header.isMpeg1 ? 2 : 1;
  const granuleChannelBits = header.isMpeg1
    ? GRANULE_CHANNEL_BITS.mpeg1
    : GRANULE_CHANNEL_BITS.mpeg2;
  return Array.from({ length: granuleCount * channelCount }, (_unused, partIndex) => {
    return (
      sideInfoBitOffset + leadingBits + partIndex * granuleChannelBits + GLOBAL_GAIN_BIT_OFFSET
    );
  });
}

/**
 * Changes one frame's global gains by the steps, each kept within what it can hold. A frame whose side
 * information is all zeros (an encoder's information frame, or silence) is left as it is. Returns true
 * when the frame was changed.
 */
function changeFrameGain(
  fileBytes: Uint8Array,
  frameOffset: number,
  header: FrameHeader,
  gainSteps: number,
): boolean {
  const bitOffsets = listGlobalGainBitOffsets(frameOffset, header);
  const gains = bitOffsets.map((bitOffset) => readBits(fileBytes, bitOffset, GLOBAL_GAIN_BITS));
  if (gains.every((gain) => gain === 0)) {
    return false;
  }
  bitOffsets.forEach((bitOffset, index) => {
    const changedGain = Math.min(LARGEST_GLOBAL_GAIN, Math.max(0, (gains[index] ?? 0) + gainSteps));
    writeBits(fileBytes, bitOffset, GLOBAL_GAIN_BITS, changedGain);
  });
  return true;
}

/** Reads a number of bits (most significant first) starting at a bit offset. */
function readBits(bytes: Uint8Array, bitOffset: number, bitCount: number): number {
  let value = 0;
  for (let bit = 0; bit < bitCount; bit++) {
    const position = bitOffset + bit;
    const byte = bytes[position >> 3] ?? 0;
    value = (value << 1) | ((byte >> (7 - (position & 7))) & 1);
  }
  return value;
}

/** Writes a number into a number of bits (most significant first) starting at a bit offset. */
function writeBits(bytes: Uint8Array, bitOffset: number, bitCount: number, value: number): void {
  for (let bit = 0; bit < bitCount; bit++) {
    const position = bitOffset + bit;
    const mask = 1 << (7 - (position & 7));
    const isSet = ((value >> (bitCount - 1 - bit)) & 1) === 1;
    const byteIndex = position >> 3;
    bytes[byteIndex] = isSet ? (bytes[byteIndex] ?? 0) | mask : (bytes[byteIndex] ?? 0) & ~mask;
  }
}
