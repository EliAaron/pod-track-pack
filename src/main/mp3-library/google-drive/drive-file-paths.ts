import { isAllowedFileName, makeSafeFileName } from "../../downloads/safe-file-name";
import { splitFileName } from "../../files/file-name-parts";
import { toNameKey } from "../../files/windows-names";
import type { DriveItem } from "../../google-drive/drive-item";

/** The longest name (without an extension) made of one that Windows doesn't take. */
const LONGEST_MADE_NAME_LENGTH = 120;

/** The name of what has none that can be kept. */
const FALLBACK_NAME = "Unnamed";

/** What lies in a folder of Google Drive and in the folders below it. */
export interface DriveTree {
  /** Every folder below it, each after the one it lies in. */
  folders: DriveItem[];
  files: DriveItem[];
}

/** A file in Google Drive, with its path below the library's folder, e.g. "Health\19.12 Sleep.mp3". */
export interface PlacedDriveFile {
  item: DriveItem;
  relativePath: string;
}

/** Where the files and folders of a tree are, as Windows writes that. */
export interface DrivePlaces {
  files: PlacedDriveFile[];
  /** The ids of the folders by their paths below the library's folder, as `toNameKey` writes them. */
  folderIdsByPathKey: ReadonlyMap<string, string>;
}

/**
 * Gives the files below a folder of Google Drive paths that Windows takes and that are all different, whatever
 * their names there are: Google Drive takes any character in a name, and several files of one name in a
 * folder. A name that Windows takes stays as it is; of several files of one path, the oldest keeps it. Folders
 * of one path count as one.
 */
export function placeDriveFiles(rootFolderId: string, { folders, files }: DriveTree): DrivePlaces {
  const pathsByFolderId = new Map([[rootFolderId, ""]]);
  const folderIdsByPathKey = new Map<string, string>();
  for (const folder of folders) {
    const parentPath = findFolderPath(folder, pathsByFolderId);
    if (parentPath !== undefined) {
      const folderPath = joinPath(parentPath, makeAllowedName(folder.name, ""));
      pathsByFolderId.set(folder.id, folderPath);
      const pathKey = toNameKey(folderPath);
      folderIdsByPathKey.set(pathKey, folderIdsByPathKey.get(pathKey) ?? folder.id);
    }
  }
  const takenPathKeys = new Set<string>();
  const placedFiles = [...files].sort(compareAges).flatMap((item): PlacedDriveFile[] => {
    const folderPath = findFolderPath(item, pathsByFolderId);
    if (folderPath === undefined) {
      return [];
    }
    const relativePath = findFreePath(folderPath, item.name, takenPathKeys);
    takenPathKeys.add(toNameKey(relativePath));
    return [{ item, relativePath }];
  });
  return { files: placedFiles, folderIdsByPathKey };
}

/** Returns the path of the folder that something lies in; undefined when that is none of the known ones. */
function findFolderPath(
  { parentIds }: DriveItem,
  pathsByFolderId: ReadonlyMap<string, string>,
): string | undefined {
  return parentIds.map((id) => pathsByFolderId.get(id)).find((path) => path !== undefined);
}

/** Returns a file's path in its folder, with a number after its name where that path is taken. */
function findFreePath(
  folderPath: string,
  name: string,
  takenPathKeys: ReadonlySet<string>,
): string {
  const { stem, extension } = splitFileName(name);
  let path = joinPath(folderPath, makeAllowedName(stem, extension));
  for (let number = 2; takenPathKeys.has(toNameKey(path)); number++) {
    path = joinPath(folderPath, makeAllowedName(`${stem} (${number})`, extension));
  }
  return path;
}

/** Returns a name as it is where Windows takes it, otherwise one made of it. */
function makeAllowedName(stem: string, extension: string): string {
  const name = `${stem}${extension}`;
  if (isAllowedFileName(name)) {
    return name;
  }
  const options = { maximumLength: LONGEST_MADE_NAME_LENGTH, fallbackName: FALLBACK_NAME };
  return `${makeSafeFileName(stem, options)}${extension}`;
}

function joinPath(folderPath: string, name: string): string {
  return folderPath === "" ? name : `${folderPath}\\${name}`;
}

/** Puts the oldest first; of the same age, always in the same order. */
function compareAges(first: DriveItem, second: DriveItem): number {
  return (
    first.createdAtMilliseconds - second.createdAtMilliseconds || (first.id < second.id ? -1 : 1)
  );
}
