import { extname } from "node:path";

/** The kinds of sound file players take, by extension, with the type each is sent as over the web. */
const TYPES_BY_EXTENSION: ReadonlyMap<string, string> = new Map([
  [".mp3", "audio/mpeg"],
  [".m4a", "audio/mp4"],
  [".m4b", "audio/mp4"],
  [".aac", "audio/aac"],
  [".wma", "audio/x-ms-wma"],
  [".wav", "audio/wav"],
  [".flac", "audio/flac"],
  [".ogg", "audio/ogg"],
  [".oga", "audio/ogg"],
  [".opus", "audio/ogg"],
]);

/** Returns true for the name of a sound file, unless it is a hidden one (by the usual leading dot). */
export function isListedSoundFileName(fileName: string): boolean {
  return !fileName.startsWith(".") && TYPES_BY_EXTENSION.has(readExtension(fileName));
}

/** Returns the type a file is sent as over the web, by its name, e.g. "audio/mpeg". */
export function readSoundFileType(fileName: string): string {
  return TYPES_BY_EXTENSION.get(readExtension(fileName)) ?? "application/octet-stream";
}

function readExtension(fileName: string): string {
  return extname(fileName).toLowerCase();
}
