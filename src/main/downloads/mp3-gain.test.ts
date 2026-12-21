import { describe, expect, it } from "vitest";
import { changeMp3Gain, readMp3GlobalGains } from "./mp3-gain";

/** An MPEG-1 Layer III frame at 128 kbps and 44.1 kHz, without padding, is 417 bytes. */
const MPEG1_FRAME_BYTES = 417;

/** An MPEG-2 Layer III frame at 64 kbps and 22.05 kHz, without padding, is 208 bytes. */
const MPEG2_FRAME_BYTES = 208;

function writeBits(bytes: Uint8Array, bitOffset: number, bitCount: number, value: number): void {
  for (let bit = 0; bit < bitCount; bit++) {
    const position = bitOffset + bit;
    if (((value >> (bitCount - 1 - bit)) & 1) === 1) {
      bytes[position >> 3] = (bytes[position >> 3] ?? 0) | (1 << (7 - (position & 7)));
    }
  }
}

/** Makes an MPEG-1 frame (stereo or mono) whose granules and channels have the given global gains. */
function createMpeg1Frame(gains: number[], isMono: boolean, hasChecksum = false): Uint8Array {
  const frame = new Uint8Array(MPEG1_FRAME_BYTES);
  frame.set([0xff, hasChecksum ? 0xfa : 0xfb, 0x90, isMono ? 0xc4 : 0x44]);
  const channelCount = isMono ? 1 : 2;
  const sideInfoBits = (4 + (hasChecksum ? 2 : 0)) * 8 + 9 + (isMono ? 5 : 3) + 4 * channelCount;
  gains.forEach((gain, partIndex) => writeBits(frame, sideInfoBits + partIndex * 59 + 21, 8, gain));
  return frame;
}

/** Makes an MPEG-2 stereo frame whose two channels have the given global gains. */
function createMpeg2Frame(gains: [number, number]): Uint8Array {
  const frame = new Uint8Array(MPEG2_FRAME_BYTES);
  frame.set([0xff, 0xf3, 0x80, 0x44]);
  const sideInfoBits = 4 * 8 + 8 + 2;
  gains.forEach((gain, channel) => writeBits(frame, sideInfoBits + channel * 63 + 21, 8, gain));
  return frame;
}

function join(...parts: Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

/** An ID3v2 tag of the given content size (all zeros), as a tagged file starts. */
function createId3Tag(contentBytes: number): Uint8Array {
  const tag = new Uint8Array(10 + contentBytes);
  tag.set([0x49, 0x44, 0x33, 3, 0, 0]);
  tag.set(
    [
      (contentBytes >> 21) & 0x7f,
      (contentBytes >> 14) & 0x7f,
      (contentBytes >> 7) & 0x7f,
      contentBytes & 0x7f,
    ],
    6,
  );
  return tag;
}

describe("changeMp3Gain", () => {
  it("raises every granule and channel's global gain by the steps", () => {
    const file = join(
      createMpeg1Frame([140, 141, 142, 143], false),
      createMpeg1Frame([150, 151, 152, 153], false),
    );
    expect(changeMp3Gain(file, 2)).toEqual({ isChanged: true, changedFrameCount: 2 });
    expect(readMp3GlobalGains(file)).toEqual([142, 143, 144, 145, 152, 153, 154, 155]);
  });

  it("lowers it for negative steps", () => {
    const file = createMpeg1Frame([140, 141, 142, 143], false);
    changeMp3Gain(file, -3);
    expect(readMp3GlobalGains(file)).toEqual([137, 138, 139, 140]);
  });

  it("finds the gains of mono frames and of MPEG-2 frames", () => {
    const file = join(createMpeg1Frame([120, 121], true), createMpeg2Frame([100, 101]));
    changeMp3Gain(file, 1);
    expect(readMp3GlobalGains(file)).toEqual([121, 122, 101, 102]);
  });

  it("starts after the ID3v2 tag", () => {
    const file = join(createId3Tag(300), createMpeg1Frame([140, 140, 140, 140], false));
    expect(changeMp3Gain(file, 1)).toEqual({ isChanged: true, changedFrameCount: 1 });
    expect(readMp3GlobalGains(file)).toEqual([141, 141, 141, 141]);
  });

  it("keeps each gain within 0 to 255", () => {
    const file = createMpeg1Frame([254, 1, 254, 1], false);
    changeMp3Gain(file, 4);
    expect(readMp3GlobalGains(file)).toEqual([255, 5, 255, 5]);
    changeMp3Gain(file, -10);
    expect(readMp3GlobalGains(file)).toEqual([245, 0, 245, 0]);
  });

  it("leaves a frame of zeros alone (an encoder's information frame)", () => {
    const file = join(
      createMpeg1Frame([0, 0, 0, 0], false),
      createMpeg1Frame([140, 140, 140, 140], false),
    );
    expect(changeMp3Gain(file, 2)).toEqual({ isChanged: true, changedFrameCount: 1 });
    expect(readMp3GlobalGains(file)).toEqual([0, 0, 0, 0, 142, 142, 142, 142]);
  });

  it("finds the frames again after something that is not a frame", () => {
    const junk = new Uint8Array(37).fill(0x55);
    const file = join(
      createMpeg1Frame([140, 140, 140, 140], false),
      junk,
      createMpeg1Frame([150, 150, 150, 150], false),
      createMpeg1Frame([160, 160, 160, 160], false),
    );
    changeMp3Gain(file, 1);
    expect(readMp3GlobalGains(file)).toEqual([
      141, 141, 141, 141, 151, 151, 151, 151, 161, 161, 161, 161,
    ]);
    expect(file.slice(MPEG1_FRAME_BYTES, MPEG1_FRAME_BYTES + 37)).toEqual(junk);
  });

  it("changes nothing in a file whose frames carry checksums", () => {
    const file = createMpeg1Frame([140, 140, 140, 140], false, true);
    const before = file.slice();
    expect(changeMp3Gain(file, 2)).toEqual({ isChanged: false, reason: "checksums" });
    expect(file).toEqual(before);
  });

  it("changes nothing in a file without frames", () => {
    expect(changeMp3Gain(new Uint8Array(500).fill(7), 2)).toEqual({
      isChanged: false,
      reason: "noFrames",
    });
  });

  it("changes only the gains, nothing else of a frame", () => {
    const file = createMpeg1Frame([140, 140, 140, 140], false);
    file.fill(0xaa, 40);
    const before = file.slice();
    changeMp3Gain(file, 1);
    changeMp3Gain(file, -1);
    expect(file).toEqual(before);
  });
});
