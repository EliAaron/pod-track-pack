import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { splitRelativePath, toNameKey } from "../../files/windows-names";
import type { DriveItem } from "../../google-drive/drive-item";
import type { StorageListing } from "../library-kind";
import { placeDriveFiles, type DrivePlaces, type PlacedDriveFile } from "./drive-file-paths";
import { readTagEntries } from "./drive-file-tags";
import { readDriveLibrary, type DriveLibraryFolder } from "./drive-library-reading";
import type { KnownDriveFiles } from "./known-drive-files";

/**
 * The files of a library in a folder of Google Drive, by their paths below it: as last read, with what the app
 * changed since.
 */
export class DriveLibraryFiles {
  /** Null until they were first read. */
  private places: DrivePlaces | null = null;
  /** The files the app deleted since it started: a listing may still have them for a moment. */
  private readonly deletedIds = new Set<string>();
  /** Counts what the app changed. */
  private changeCount = 0;

  constructor(
    private readonly folder: DriveLibraryFolder,
    private readonly knownFiles: KnownDriveFiles,
  ) {}

  /** Reads the files afresh. Fails plainly when the library's folder isn't there. */
  async read(): Promise<StorageListing> {
    const { places, isWhole } = await this.readPlaces();
    return { files: places.files.map(describeFile), isWhole };
  }

  /** Returns the file at a path; null when there is none. */
  async find(relativePath: string): Promise<DriveItem | null> {
    const { files } = await this.getPlaces();
    return files.find((file) => isAtPath(file, relativePath))?.item ?? null;
  }

  /** Returns the id of the folder that a file of the given path goes into, made where it isn't there. */
  async requireFolderOf(relativePath: string): Promise<string> {
    let folderId = this.folder.folderId;
    let folderPath = "";
    for (const name of splitRelativePath(relativePath).slice(0, -1)) {
      folderPath = folderPath === "" ? name : `${folderPath}\\${name}`;
      folderId = await this.requireFolderAt(folderPath, { name, parentId: folderId });
    }
    return folderId;
  }

  /** Notes that a file was put at a path, in place of one that was there. */
  async noteStored(relativePath: string, item: DriveItem): Promise<void> {
    const places = await this.getPlaces();
    const otherFiles = places.files.filter((file) => !isAtPath(file, relativePath));
    this.changePlaces({ ...places, files: [...otherFiles, { item, relativePath }] });
  }

  /** Notes that a file was deleted. */
  async noteDeleted(fileId: string): Promise<void> {
    const places = await this.getPlaces();
    this.deletedIds.add(fileId);
    this.changePlaces({ ...places, files: places.files.filter(({ item }) => item.id !== fileId) });
  }

  /** Forgets what is kept of the files: the folder isn't a library's any more. */
  forget(): void {
    this.keepKnownFiles([]);
  }

  private async getPlaces(): Promise<DrivePlaces> {
    return this.places ?? (await this.readPlaces()).places;
  }

  private async readPlaces(): Promise<{ places: DrivePlaces; isWhole: boolean }> {
    const { changeCount, deletedIds, folder } = this;
    const { tree, unknownIds, isWhole } = await readDriveLibrary(folder, {
      fileIds: this.knownFiles.read(folder.folderId),
      deletedIds,
    });
    const places = placeDriveFiles(folder.folderId, tree);
    // What the app changed meanwhile, it knows better than this reading does
    if (changeCount === this.changeCount) {
      this.places = places;
      this.keepKnownFiles([...listFileIds(places), ...unknownIds]);
    }
    return { places, isWhole };
  }

  private changePlaces(places: DrivePlaces): void {
    this.changeCount++;
    this.places = places;
    const fileIds = new Set([
      ...this.knownFiles.read(this.folder.folderId).filter((id) => !this.deletedIds.has(id)),
      ...listFileIds(places),
    ]);
    this.keepKnownFiles([...fileIds]);
  }

  private keepKnownFiles(fileIds: readonly string[]): void {
    this.knownFiles.keep(this.folder.folderId, fileIds);
  }

  /** Returns the id of the folder at a path below the library's, made where it isn't there. */
  private async requireFolderAt(
    folderPath: string,
    newFolder: { name: string; parentId: string },
  ): Promise<string> {
    const { folderIdsByPathKey } = await this.getPlaces();
    const pathKey = toNameKey(folderPath);
    const knownFolderId = folderIdsByPathKey.get(pathKey);
    if (knownFolderId !== undefined) {
      return knownFolderId;
    }
    const { id } = await this.folder.drive.createFolder(newFolder);
    const places = await this.getPlaces();
    this.changePlaces({
      ...places,
      folderIdsByPathKey: new Map(places.folderIdsByPathKey).set(pathKey, id),
    });
    return id;
  }
}

function isAtPath(file: PlacedDriveFile, relativePath: string): boolean {
  return toNameKey(file.relativePath) === toNameKey(relativePath);
}

function listFileIds({ files }: DrivePlaces): string[] {
  return files.map(({ item }) => item.id);
}

/** Describes a file as the MP3 library screen shows it. */
function describeFile({ item, relativePath }: PlacedDriveFile): Mp3LibraryFile {
  return {
    relativePath,
    name: splitRelativePath(relativePath).at(-1) ?? relativePath,
    ...readTagEntries(item.properties),
    plannedChanges: null,
    sizeBytes: item.sizeBytes,
  };
}
