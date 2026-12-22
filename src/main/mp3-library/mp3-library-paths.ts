import { win32 } from "node:path";
import { isBelowFolder } from "../files/folder-relations";

// Windows paths as the MP3 library feature reads them (Windows' own rules, wherever the code runs).

/** A folder's place: the letter of its drive, and its path below the drive. */
interface DrivePath {
  /** Upper case, e.g. "F". */
  driveLetter: string;
  /** E.g. "Podcasts" or "Music\Podcasts"; empty for the drive itself. */
  pathBelowDrive: string;
}

/**
 * Splits a folder's path into its drive letter and its path below the drive. Returns null for a folder
 * that is not on a drive with a letter (e.g. a network address).
 */
export function splitDrivePath(folderPath: string): DrivePath | null {
  const normalizedPath = win32.normalize(folderPath);
  const { root } = win32.parse(normalizedPath);
  const driveLetter = /^([A-Za-z]):\\$/.exec(root)?.[1];
  if (driveLetter === undefined) {
    return null;
  }
  return {
    driveLetter: driveLetter.toUpperCase(),
    pathBelowDrive: normalizedPath.slice(root.length).replace(/\\+$/, ""),
  };
}

/** Returns the path of a folder on a drive, e.g. ("F", "Podcasts") gives "F:\Podcasts". */
export function joinDrivePath(driveLetter: string, pathBelowDrive: string): string {
  return win32.join(`${driveLetter}:\\`, pathBelowDrive);
}

/**
 * Returns the full path of what a relative path names inside a folder, or null when it names the folder
 * itself or anything outside it (e.g. through "..", or a path of its own drive).
 */
export function resolveInsideFolder(folderPath: string, relativePath: string): string | null {
  const resolvedPath = win32.resolve(folderPath, relativePath);
  return isBelowFolder(folderPath, resolvedPath) ? resolvedPath : null;
}

/** Splits a path below the MP3 library's folder into its parts (Windows writes "\", "/" is taken too). */
export function splitRelativePath(relativePath: string): string[] {
  return relativePath.split(/[\\/]/).filter((part) => part !== "");
}

/** Returns true when two names (or paths) are the same to Windows, which doesn't tell letter case apart. */
export function isSameName(first: string, second: string): boolean {
  return first.normalize("NFC").toLowerCase() === second.normalize("NFC").toLowerCase();
}
