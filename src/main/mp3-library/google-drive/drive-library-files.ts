import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import type { OpenedFile } from "../../files/opened-file";
import { splitRelativePath, toNameKey } from "../../files/windows-names";
import { waitOutBreaks } from "../../google-drive/connection-breaks";
import type { DriveItem } from "../../google-drive/drive-item";
import { findAlbumName } from "../../sound-files/album-grouping";
import type { StorageListing } from "../library-kind";
import { placeDriveFiles, type DrivePlaces, type PlacedDriveFile } from "./drive-file-paths";
import { readTagEntries } from "./drive-file-tags";
import { readDriveLibrary, type DriveLibraryFolder } from "./drive-library-reading";
import type { KnownDriveFile, KnownDriveFiles } from "./known-drive-files";

/** What a reading of the files found. */
interface PlacesReading {
  places: DrivePlaces;
  /** The files known before of which can't be told now whether they are still there. */
  unknownFiles: KnownDriveFile[];
  isWhole: boolean;
}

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
    const { places, unknownFiles, isWhole } = await this.readPlaces();
    return {
      files: places.files.map(describeFile),
      // In the user's own Google Drive the next reading tells what became of them
      isWhole: isWhole && (!this.folder.isOwn || unknownFiles.length === 0),
      unseenFiles: unknownFiles.map(({ albumName, name }) => ({ albumName, name })),
    };
  }

  /** Returns the file at a path; null when there is none. */
  async find(relativePath: string): Promise<DriveItem | null> {
    const { files } = await this.getPlaces();
    return files.find((file) => isAtPath(file, relativePath))?.item ?? null;
  }

  /**
   * Opens the file at a path to be read; returns null when it is gone.
   *
   * @param stopSignal Ends the waiting for the connection early: the opening then fails.
   */
  async open(relativePath: string, stopSignal?: AbortSignal): Promise<OpenedFile | null> {
    const { drive } = this.folder;
    const file = await waitOutBreaks(async () => {
      const listedFile = await this.find(relativePath);
      // It may have been changed or deleted since it was listed
      return listedFile && drive.findItem(listedFile.id);
    }, stopSignal);
    return file === null || file.isTrashed
      ? null
      : {
          sizeBytes: file.sizeBytes,
          modifiedAtMilliseconds: file.modifiedAtMilliseconds,
          md5: file.md5,
          read: (readingStopSignal) => drive.readContent(file, readingStopSignal),
        };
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

  private async readPlaces(): Promise<PlacesReading> {
    const { changeCount, deletedIds, folder } = this;
    const knownFiles = this.knownFiles.read(folder.folderId);
    const { tree, unknownIds, isWhole } = await readDriveLibrary(folder, {
      fileIds: knownFiles.map(({ id }) => id),
      deletedIds,
    });
    const places = placeDriveFiles(folder.folderId, tree);
    const unknownFiles = knownFiles.filter(({ id }) => unknownIds.has(id));
    // What the app changed meanwhile, it knows better than this reading does
    if (changeCount === this.changeCount) {
      this.places = places;
      this.keepKnownFiles([...listKnownFiles(places), ...unknownFiles]);
    }
    return { places, unknownFiles, isWhole };
  }

  private changePlaces(places: DrivePlaces): void {
    this.changeCount++;
    this.places = places;
    const filesThere = listKnownFiles(places);
    const idsThere = new Set(filesThere.map(({ id }) => id));
    const otherFiles = this.knownFiles
      .read(this.folder.folderId)
      .filter(({ id }) => !idsThere.has(id) && !this.deletedIds.has(id));
    this.keepKnownFiles([...filesThere, ...otherFiles]);
  }

  private keepKnownFiles(files: readonly KnownDriveFile[]): void {
    this.knownFiles.keep(this.folder.folderId, files);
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

function listKnownFiles({ files }: DrivePlaces): KnownDriveFile[] {
  return files.map((file) => {
    const describedFile = describeFile(file);
    return { id: file.item.id, albumName: findAlbumName(describedFile), name: describedFile.name };
  });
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
