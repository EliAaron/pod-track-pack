import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import type { WaitingFiles } from "@shared/mp3-library/mp3-library";
import { compareNames } from "./name-order";

/** A finished MP3 file that waits on the computer to be sent to the MP3 library. */
export interface WaitingFile {
  /** The name of its album's folder: the same in the waiting folder and in the MP3 library. */
  albumFolderName: string;
  name: string;
  /** Its full path on the computer. */
  path: string;
  sizeBytes: number;
  /** When it was last written, rounded to whole milliseconds. */
  modifiedAtMilliseconds: number;
}

const MP3_FILE_NAME_PATTERN = /\.mp3$/i;

/**
 * Lists the MP3 files in the album folders of the waiting folder, by album and then by name (so an
 * album's files go in the order they came out, as their names start with the date). A folder that isn't
 * there, or can't be read, gives no files.
 */
export async function listWaitingFiles(waitingFolderPath: string): Promise<WaitingFile[]> {
  const albumFolderNames = (await listEntryNames(waitingFolderPath, "folders")).sort(compareNames);
  const filesByAlbum = await Promise.all(
    albumFolderNames.map((albumFolderName) => listAlbumFiles(waitingFolderPath, albumFolderName)),
  );
  return filesByAlbum.flat();
}

/** Returns how many the files are and how much room they take together. */
export function summarizeWaitingFiles(files: readonly WaitingFile[]): WaitingFiles {
  return {
    count: files.length,
    sizeBytes: files.reduce((sizeBytes, file) => sizeBytes + file.sizeBytes, 0),
  };
}

/** Lists the MP3 files directly in one album folder of the waiting folder, by name. */
async function listAlbumFiles(
  waitingFolderPath: string,
  albumFolderName: string,
): Promise<WaitingFile[]> {
  const albumFolderPath = join(waitingFolderPath, albumFolderName);
  const fileNames = (await listEntryNames(albumFolderPath, "files"))
    .filter((fileName) => MP3_FILE_NAME_PATTERN.test(fileName))
    .sort(compareNames);
  const files = await Promise.all(
    fileNames.map((name) => readWaitingFile(albumFolderName, name, join(albumFolderPath, name))),
  );
  return files.filter((file) => file !== null);
}

/** Reads one waiting file's size and time; null when it is gone meanwhile. */
async function readWaitingFile(
  albumFolderName: string,
  name: string,
  path: string,
): Promise<WaitingFile | null> {
  try {
    const { size, mtimeMs } = await stat(path);
    return {
      albumFolderName,
      name,
      path,
      sizeBytes: size,
      modifiedAtMilliseconds: Math.round(mtimeMs),
    };
  } catch {
    return null;
  }
}

/** Returns the names of a folder's own folders or files; none when the folder can't be read. */
async function listEntryNames(
  folderPath: string,
  entryKind: "folders" | "files",
): Promise<string[]> {
  try {
    const entries = await readdir(folderPath, { withFileTypes: true });
    return entries
      .filter((entry) => (entryKind === "folders" ? entry.isDirectory() : entry.isFile()))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}
