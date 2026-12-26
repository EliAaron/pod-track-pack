import { readdir, rm, rmdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import { compareNames } from "@shared/mp3-library/name-order";

/** A finished MP3 file that waits on the computer to be sent to the MP3 libraries. */
export interface WaitingFile {
  /**
   * Its path below the waiting folder, e.g. "Health\2026-12-19 Sleep.mp3": in its album's folder. In an
   * MP3 library it gets the same path.
   */
  relativePath: string;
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

/**
 * Removes a file from the computer for good, and its album's folder when that leaves it empty. A file that
 * was written again since (e.g. downloaded again) stays, and so does one that can't be removed (e.g.
 * another program holds it open).
 */
export async function removeWaitingFile(file: WaitingFile): Promise<void> {
  const fileNow = await readWaitingFile(file);
  if (
    fileNow?.sizeBytes !== file.sizeBytes ||
    fileNow.modifiedAtMilliseconds !== file.modifiedAtMilliseconds
  ) {
    return;
  }
  try {
    await rm(file.path);
  } catch (error) {
    console.warn(`The sent file "${file.path}" could not be removed from the computer.`, error);
    return;
  }
  // Fails while the folder still holds files, which then simply stays
  await rmdir(dirname(file.path)).catch(() => undefined);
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
    fileNames.map((name) =>
      readWaitingFile({
        relativePath: `${albumFolderName}\\${name}`,
        name,
        path: join(albumFolderPath, name),
      }),
    ),
  );
  return files.filter((file) => file !== null);
}

/** Reads one waiting file's size and time; null when it is gone meanwhile. */
async function readWaitingFile({
  relativePath,
  name,
  path,
}: Pick<WaitingFile, "relativePath" | "name" | "path">): Promise<WaitingFile | null> {
  try {
    const { size, mtimeMs } = await stat(path);
    return {
      relativePath,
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
