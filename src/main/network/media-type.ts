import mime from "mime";

/** The type that says nothing of a file but that it is bytes. */
const ANY_BYTES_TYPE = "application/octet-stream";

/** The usual extensions of the types that the list of types gives an unusual one, or none. */
const USUAL_EXTENSIONS: ReadonlyMap<string, string> = new Map([
  ["audio/mpeg", "mp3"],
  ["audio/ogg", "ogg"],
  ["audio/aac", "aac"],
  ["audio/flac", "flac"],
  ["video/quicktime", "mov"],
  ["application/x-gzip", "gz"],
  ["application/vnd.microsoft.portable-executable", "exe"],
  ["application/x-msi", "msi"],
]);

/** The types of texts: "text/...", and those written in XML, e.g. "application/rss+xml". */
const TEXT_TYPE_PATTERN = /^text\/|[/+]xml$/;

/**
 * Returns the type a "Content-Type" header states, in small letters and without what follows it, e.g.
 * "text/html" of "Text/HTML; charset=utf-8"; empty where it states none.
 */
export function readMediaType(contentType: string | null): string {
  return contentType?.split(";")[0]?.trim().toLowerCase() ?? "";
}

/** Returns true for the type of a text (see `readMediaType`). */
export function isTextType(mediaType: string): boolean {
  return TEXT_TYPE_PATTERN.test(mediaType);
}

/**
 * Returns the extension that files of a type usually have, with its dot, e.g. ".pdf"; empty for a type
 * that isn't known or doesn't say what the file is.
 */
export function getUsualExtension(mediaType: string): string {
  if (mediaType === ANY_BYTES_TYPE) {
    return "";
  }
  const extension = USUAL_EXTENSIONS.get(mediaType) ?? mime.getExtension(mediaType);
  return extension ? `.${extension}` : "";
}
