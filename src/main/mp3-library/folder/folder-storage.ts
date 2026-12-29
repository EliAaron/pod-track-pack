import { join } from "node:path";
import type { OrganizingProgress } from "@shared/mp3-library/mp3-library";
import { NO_MP3_LIBRARY_PLACE } from "@shared/mp3-library/mp3-library-kinds";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import { PlainFailure } from "../../failures/plain-failure";
import { areFoldersApart } from "../../files/folder-relations";
import { openLocalFile, type OpenedFile } from "../../files/opened-file";
import type { HelperProgramProvider } from "../../helper-programs/helper-program-provider";
import type { SoundTagReader } from "../../sound-files/sound-tag-reader";
import {
  NoRoomInStorage,
  type FileToStore,
  type LibraryStorage,
  type StorageListing,
  type StorageLook,
  type StorageSpace,
  type StoringOptions,
} from "../library-kind";
import { writeFileChecked } from "./checked-file-writing";
import type { ChosenFolder } from "./chosen-folder";
import { readDriveSpace } from "./drive-space";
import {
  deleteMp3LibraryFiles,
  listMp3LibraryFiles,
  type Mp3LibraryFileReading,
} from "./mp3-library-files";
import { Mp3LibraryFinder } from "./mp3-library-finder";
import { WAITING_FOLDER_NOT_APART_REASON } from "./mp3-library-folder-choice";
import { readMp3LibraryMarkerId } from "./mp3-library-marker";
import { organizeMp3LibraryFiles } from "./mp3-library-organizing";
import { changeMp3Tags } from "./mp3-tag-changer";
import { removeUnfinishedFiles } from "./unfinished-files";

/** What the folders' files are read and changed with. */
export interface FolderStorageDependencies {
  tagReader: SoundTagReader;
  /** Gives ffmpeg, which changes files' tags when they are organized. */
  helperPrograms: HelperProgramProvider;
  getOrganizingSettings: () => Mp3LibraryOrganizingSettings;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
}

/**
 * An MP3 library's folder, on an MP3 player, a memory card, or the computer: found at whatever drive letter
 * by the marker file in it.
 */
export class FolderStorage implements LibraryStorage {
  private readonly finder = new Mp3LibraryFinder();

  /**
   * @param lastFolderPath Where the folder was last found; null while it never was. It is kept while the
   *   folder isn't found: a drive that is busy with a copying may only be late to answer.
   */
  constructor(
    private readonly chosenFolder: ChosenFolder,
    private lastFolderPath: string | null,
    private readonly dependencies: FolderStorageDependencies,
  ) {}

  async look(): Promise<StorageLook> {
    const folderPath = await this.finder.find(this.chosenFolder, this.lastFolderPath);
    const look = { ...NO_MP3_LIBRARY_PLACE, isKnown: true };
    if (folderPath === null) {
      return {
        ...look,
        presence: "disconnected",
        location: this.chosenFolder.pathBelowDrive,
        absenceRemedy: "chooseFolder",
        space: null,
      };
    }
    this.lastFolderPath = folderPath;
    const space = await readDriveSpace(folderPath);
    return { ...look, presence: "connected", location: folderPath, space };
  }

  async isConnected(): Promise<boolean> {
    return this.lastFolderPath !== null && this.isFolderAt(this.lastFolderPath);
  }

  async readSpace(): Promise<StorageSpace | null> {
    return this.lastFolderPath === null ? null : readDriveSpace(this.lastFolderPath);
  }

  async listFiles(): Promise<StorageListing> {
    const folderPath = this.requireFolderPath();
    const { files, isWhole } = await listMp3LibraryFiles(folderPath, this.createFileReading());
    // A library that was disconnected meanwhile has files that weren't found
    return { files, isWhole: isWhole && (await this.isFolderAt(folderPath)) };
  }

  openFile(relativePath: string): Promise<OpenedFile | null> {
    return openLocalFile(join(this.requireFolderPath(), relativePath));
  }

  prepareForFiles(): Promise<void> {
    const waitingFolderPath = this.dependencies.getWaitingFolderPath();
    return areFoldersApart(this.requireFolderPath(), waitingFolderPath)
      ? Promise.resolve()
      : Promise.reject(new PlainFailure(WAITING_FOLDER_NOT_APART_REASON));
  }

  async putFile(
    { relativePath }: FileToStore,
    source: OpenedFile,
    { onStoredBytes, stopSignal }: StoringOptions,
  ): Promise<void> {
    try {
      const targetPath = join(this.requireFolderPath(), relativePath);
      await writeFileChecked(source, targetPath, { onWrittenBytes: onStoredBytes, stopSignal });
    } catch (error) {
      const isDriveFull = (error as NodeJS.ErrnoException | undefined)?.code === "ENOSPC";
      throw isDriveFull ? new NoRoomInStorage(undefined, { cause: error }) : error;
    }
  }

  async deleteFiles(relativePaths: readonly string[]): Promise<number> {
    const folderPath = this.requireFolderPath();
    const notDeletedCount = await deleteMp3LibraryFiles(folderPath, relativePaths);
    if (!(await this.isFolderAt(folderPath))) {
      // The files of an MP3 library that is gone look deleted, but they are still on it
      throw new PlainFailure("Disconnected during the deletion.");
    }
    return notDeletedCount;
  }

  removeUnfinishedFiles(): Promise<void> {
    return removeUnfinishedFiles(this.requireFolderPath());
  }

  async organizeFiles(
    onProgress: (progress: Omit<OrganizingProgress, "times">) => void,
  ): Promise<number> {
    const folderPath = this.requireFolderPath();
    const { files } = await listMp3LibraryFiles(folderPath, this.createFileReading());
    return organizeMp3LibraryFiles(files, {
      mp3LibraryFolderPath: folderPath,
      changeTags: async (filePath, changes, onWrittenBytes) => {
        const ffmpegPath = await this.dependencies.helperPrograms.getProgramPath("ffmpeg");
        await changeMp3Tags(ffmpegPath, filePath, { changes, onWrittenBytes });
      },
      onProgress,
    });
  }

  /** Returns true while the chosen folder is at a path. */
  private async isFolderAt(folderPath: string): Promise<boolean> {
    return (await readMp3LibraryMarkerId(folderPath)) === this.chosenFolder.markerId;
  }

  /** Returns where the folder was last found. Fails plainly while it never was. */
  private requireFolderPath(): string {
    if (this.lastFolderPath === null) {
      throw new PlainFailure("MP3 library not connected.");
    }
    return this.lastFolderPath;
  }

  /** How the files are read now: with the tag reader, and the organizing settings as they are. */
  private createFileReading(): Mp3LibraryFileReading {
    const { tagReader, getOrganizingSettings } = this.dependencies;
    return { tagReader, organizingSettings: getOrganizingSettings() };
  }
}
