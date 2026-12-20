/** A picture format the app keeps: how its files are named, and what the pages are told they are. */
interface PictureFormat {
  extension: string;
  contentType: string;
  /** True when a file's first bytes are this format's. */
  matches: (firstBytes: Buffer) => boolean;
}

/** The formats the app keeps: what a show's picture comes in, and every page and ffmpeg can read. */
const PICTURE_FORMATS: readonly PictureFormat[] = [
  {
    extension: ".jpg",
    contentType: "image/jpeg",
    matches: (firstBytes) => startsWithBytes(firstBytes, [0xff, 0xd8, 0xff]),
  },
  {
    extension: ".png",
    contentType: "image/png",
    matches: (firstBytes) => startsWithBytes(firstBytes, [0x89, 0x50, 0x4e, 0x47]),
  },
  {
    extension: ".gif",
    contentType: "image/gif",
    matches: (firstBytes) => firstBytes.toString("latin1", 0, 4) === "GIF8",
  },
  {
    extension: ".webp",
    contentType: "image/webp",
    matches: (firstBytes) =>
      firstBytes.toString("latin1", 0, 4) === "RIFF" &&
      firstBytes.toString("latin1", 8, 12) === "WEBP",
  },
];

/** How many of a file's first bytes tell its format. */
export const PICTURE_FORMAT_BYTE_COUNT = 12;

/**
 * Returns the extension for a picture file by what the file's first bytes show it to be (an address's own
 * word for its type is often missing or wrong); undefined when it is not a picture the app keeps.
 */
export function findPictureExtension(firstBytes: Buffer): string | undefined {
  return PICTURE_FORMATS.find((format) => format.matches(firstBytes))?.extension;
}

/** Returns the type to tell a page for a kept picture's file, by its extension. */
export function findPictureContentType(extension: string): string | undefined {
  return PICTURE_FORMATS.find((format) => format.extension === extension)?.contentType;
}

/** Returns the extensions of the pictures the app keeps. */
export function getPictureExtensions(): string[] {
  return PICTURE_FORMATS.map((format) => format.extension);
}

function startsWithBytes(bytes: Buffer, expectedBytes: readonly number[]): boolean {
  return expectedBytes.every((expectedByte, index) => bytes[index] === expectedByte);
}
