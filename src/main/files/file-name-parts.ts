/** A file's name in its two parts. */
export interface FileNameParts {
  /** The name before its extension. */
  stem: string;
  /** The extension with its dot, e.g. ".zip", ".tar.gz"; empty where the name has none. */
  extension: string;
}

/**
 * What the end of a name must be to be its extension: letters and digits, with a letter among them (the
 * "2" of "App 1.2" isn't one). ".tar" belongs to the extension that follows it.
 */
const EXTENSION_PATTERN = /(?:\.tar)?\.(?=\d*[a-z])[a-z\d]{1,12}$/i;

/** Splits a file's name into the name itself and its extension. */
export function splitFileName(fileName: string): FileNameParts {
  const extension = EXTENSION_PATTERN.exec(fileName)?.[0] ?? "";
  // A name that would be nothing but an extension (".htaccess") has none
  return extension.length === fileName.length
    ? { stem: fileName, extension: "" }
    : { stem: fileName.slice(0, fileName.length - extension.length), extension };
}

/** Returns the last part of a path, whichever slashes it is written with; null where that is empty. */
export function readLastPathPart(path: string): string | null {
  const lastPart = path.split(/[/\\]/).at(-1)?.trim() ?? "";
  return lastPart === "" ? null : lastPart;
}
