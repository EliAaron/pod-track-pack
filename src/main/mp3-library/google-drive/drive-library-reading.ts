import { runLimited } from "../../async/run-limited";
import { PlainFailure } from "../../failures/plain-failure";
import type { DriveItem } from "../../google-drive/drive-item";
import type { GoogleDriveClient } from "../../google-drive/google-drive-client";
import { isListedSoundFileName } from "../../sound-files/sound-file-names";
import type { DriveTree } from "./drive-file-paths";

/** How many files are asked for by themselves at the same time. */
const CONCURRENT_QUESTIONS = 8;

/** A library's folder in Google Drive. */
export interface DriveLibraryFolder {
  folderId: string;
  drive: GoogleDriveClient;
  /**
   * True where what Google doesn't find is gone, as in the user's own Google Drive; false where it may only
   * be out of sight.
   */
  isNotFoundGone: boolean;
}

/** What is known of a library's files before they are read, by their ids. */
interface KnownIds {
  /** The files that were in it. */
  fileIds: readonly string[];
  /** The files that the app deleted from it. */
  deletedIds: ReadonlySet<string>;
}

/** What a reading of a library's folder found. */
interface DriveLibraryReading {
  /** Its folders and its sound files. */
  tree: DriveTree;
  /** The ids of the files known before that can't be told now whether they are still there. */
  unknownIds: string[];
  /** False when files that are there may be missing. */
  isWhole: boolean;
}

/** A file that was asked for by itself. */
interface AskedFile {
  id: string;
  /** Null when Google doesn't find it, or can't be asked now. */
  file: DriveItem | null;
  whereabouts: "there" | "gone" | "unknown";
}

/**
 * Reads what is in a library's folder in Google Drive. A listing may be behind for a moment, or be empty as
 * the folder is out of sight: where it disagrees with what is known (a file that was there is missing, one
 * that was deleted is listed), the file is asked for by itself. Fails plainly when the folder isn't there.
 */
export async function readDriveLibrary(
  folder: DriveLibraryFolder,
  { fileIds, deletedIds }: KnownIds,
): Promise<DriveLibraryReading> {
  const [{ folders, files, isWhole }] = await Promise.all([
    listTree(folder),
    requireLibraryFolder(folder),
  ]);
  const listedIds = new Set(files.map(({ id }) => id));
  const doubtfulIds = [
    ...fileIds.filter((id) => !listedIds.has(id)),
    ...[...listedIds].filter((id) => deletedIds.has(id)),
  ];
  const askedFiles = await askForFiles(doubtfulIds, folder, folders);
  const filesThere = askedFiles.flatMap(({ file, whereabouts }) =>
    file !== null && whereabouts === "there" ? [file] : [],
  );
  const unknownIds = askedFiles
    .filter(({ whereabouts }) => whereabouts === "unknown")
    .map(({ id }) => id);
  return {
    tree: { folders, files: [...files.filter(({ id }) => !deletedIds.has(id)), ...filesThere] },
    unknownIds,
    isWhole: isWhole && unknownIds.length === 0,
  };
}

/** Lists a library's folder and every folder below it, one level after the other. */
async function listTree({
  folderId,
  drive,
}: DriveLibraryFolder): Promise<DriveTree & { isWhole: boolean }> {
  const tree: DriveTree = { folders: [], files: [] };
  let isWhole = true;
  let folderIds = [folderId];
  while (folderIds.length > 0) {
    const level = await drive.listFolders(folderIds);
    const folders = level.items.filter((item) => item.isFolder);
    tree.folders.push(...folders);
    tree.files.push(...level.items.filter(isListedFile));
    isWhole &&= level.isWhole;
    folderIds = folders.map(({ id }) => id);
  }
  return { ...tree, isWhole };
}

function isListedFile({ isFolder, name }: DriveItem): boolean {
  return !isFolder && isListedSoundFileName(name);
}

/** Fails plainly when a library's folder isn't there: everything in it would look deleted. */
async function requireLibraryFolder({ folderId, drive }: DriveLibraryFolder): Promise<void> {
  const folder = await drive.findItem(folderId);
  if (folder === null || folder.isTrashed) {
    throw new PlainFailure("The library's folder wasn't found in Google Drive.");
  }
}

/** Asks for files by themselves, and finds out where each is. */
async function askForFiles(
  fileIds: readonly string[],
  library: DriveLibraryFolder,
  folders: readonly DriveItem[],
): Promise<AskedFile[]> {
  const folderIds = new Set([library.folderId, ...folders.map(({ id }) => id)]);
  const askedFiles: AskedFile[] = [];
  await runLimited(fileIds, CONCURRENT_QUESTIONS, async (id) => {
    try {
      const file = await library.drive.findItem(id);
      const whereabouts = await findWhereabouts(file, library, folderIds);
      askedFiles.push({ id, file, whereabouts });
    } catch (error) {
      console.warn("A file in Google Drive could not be asked for.", error);
      askedFiles.push({ id, file: null, whereabouts: "unknown" });
    }
  });
  return askedFiles;
}

/**
 * Finds out where a file is.
 *
 * @param file The file as Google tells of it; null when Google doesn't find it.
 * @param folderIds The library's folder, and those below it.
 */
async function findWhereabouts(
  file: DriveItem | null,
  { drive, isNotFoundGone }: DriveLibraryFolder,
  folderIds: ReadonlySet<string>,
): Promise<AskedFile["whereabouts"]> {
  if (file === null) {
    return isNotFoundGone ? "gone" : "unknown";
  }
  if (file.isTrashed) {
    return "gone";
  }
  if (file.parentIds.some((id) => folderIds.has(id))) {
    return "there";
  }
  // Either its folder is in the library and only isn't listed yet, or it was moved out of the library
  return !isNotFoundGone || (await isBelowFolders(file, drive, folderIds)) ? "unknown" : "gone";
}

/** Returns true when something lies in one of the folders, or anywhere below them. */
async function isBelowFolders(
  { parentIds: [parentId] }: DriveItem,
  drive: GoogleDriveClient,
  folderIds: ReadonlySet<string>,
): Promise<boolean> {
  if (parentId === undefined) {
    return false;
  }
  if (folderIds.has(parentId)) {
    return true;
  }
  const parent = await drive.findItem(parentId);
  return parent !== null && isBelowFolders(parent, drive, folderIds);
}
