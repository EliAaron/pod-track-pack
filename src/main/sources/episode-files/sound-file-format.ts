/** How many of a file's first bytes `isMp3FileStart` needs. */
export const MP3_FILE_START_BYTES = 4;

/** The letters an MP3 file's tags (ID3) start with, which most MP3 files start with. */
const ID3_TAG_START = [0x49, 0x44, 0x33];

/**
 * Returns true when a file's first bytes are an MP3 file's: the start of its tags (ID3), or the start of
 * an MPEG layer III sound frame. Tells a sound file by what is in it, not by its address or stated type.
 */
export function isMp3FileStart(firstBytes: Uint8Array): boolean {
  if (firstBytes.length < MP3_FILE_START_BYTES) {
    return false;
  }
  const hasTagStart = ID3_TAG_START.every((byte, index) => firstBytes[index] === byte);
  return hasTagStart || isLayer3FrameStart(firstBytes[0] ?? 0, firstBytes[1] ?? 0);
}

/**
 * True for the first two bytes of an MPEG sound frame of layer III: eleven set bits, an MPEG version
 * that exists, and the layer's own two bits (which set it apart from AAC sound, whose frames start alike).
 */
function isLayer3FrameStart(firstByte: number, secondByte: number): boolean {
  const hasFrameSync = firstByte === 0xff && (secondByte & 0xe0) === 0xe0;
  const versionBits = (secondByte >> 3) & 0b11;
  const layerBits = (secondByte >> 1) & 0b11;
  return hasFrameSync && versionBits !== 0b01 && layerBits === 0b01;
}
