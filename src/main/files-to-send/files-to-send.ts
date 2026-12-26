import { relative } from "node:path";
import type { Download } from "@shared/downloads/download";
import { toFileKey, type FileIdentity } from "@shared/mp3-library/file-key";
import {
  findDestinationLibraryIds,
  type DestinationChoices,
} from "@shared/mp3-library/library-destinations";
import type { Mp3LibraryFile, WaitingFiles } from "@shared/mp3-library/mp3-library";
import { listDownloadsToCome, type DownloadedFile } from "@shared/mp3-library/send-when-ready";
import { moveToRecycleBin } from "../files/recycle-bin";
import type { SettingsStore } from "../settings/settings-store";
import { findAlbumName, groupFilesByAlbum } from "../sound-files/album-grouping";
import { NO_SOUND_FILE_TAGS, type SoundTagReader } from "../sound-files/sound-tag-reader";
import { decideComputerCopy, findWaitingLibraryIds } from "./waiting-file-record";
import { WaitingFileRecords } from "./waiting-file-records";
import { listWaitingFiles, removeWaitingFile, type WaitingFile } from "./waiting-files";

/** A file that waits on the computer, with the album it counts in. */
export interface FileToSend extends WaitingFile {
  albumName: string;
  /** The file as the pages show it. */
  description: Mp3LibraryFile;
}

/** How a deletion of files from a library's To send went. */
interface DeclineResult {
  /** The files that are off the library's list. */
  declinedFiles: FileIdentity[];
  /** How many stay on it, as they couldn't be moved to the Recycle Bin. */
  notDeletedCount: number;
}

/** What the files to send are read with, and what decides where they go. */
interface FilesToSendDependencies {
  settingsStore: SettingsStore;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
  tagReader: SoundTagReader;
  /** Returns what a file's MP3 libraries are found among, as it is now. */
  getDestinationChoices: () => DestinationChoices;
  /** Returns the downloads, whose files for an MP3 library are to be sent once they are there. */
  getDownloads: () => readonly Download[];
  /** Returns true where a file's copy on the computer is removed once every library has it. */
  isComputerCopyRemoved: () => boolean;
}

/**
 * The files to send to the MP3 libraries: the finished ones that wait on the computer, and the downloads
 * whose files are still to come. A file waits there once for all the libraries it goes to; its copy on
 * the computer goes when none waits for it any more.
 */
export class FilesToSend {
  private readonly records: WaitingFileRecords;
  /** The files in the waiting folder as last read, in the order they are sent. */
  private files: readonly FileToSend[] = [];
  /** The finished downloads whose files no reading of the waiting folder has taken in yet. */
  private arrivedDownloads: readonly DownloadedFile[] = [];
  private downloadedFiles: readonly DownloadedFile[] = [];
  /** The files that are being copied, by the id of the library they are copied to. */
  private readonly copiedFilesByLibraryId = new Map<string, WaitingFile>();

  constructor(private readonly dependencies: FilesToSendDependencies) {
    this.records = new WaitingFileRecords(dependencies.settingsStore);
  }

  /** Reads the waiting folder. The downloads that finished before have their files among the read ones. */
  async read(): Promise<void> {
    const { arrivedDownloads } = this;
    const recordsBefore = this.records.getAll();
    const files = await listWaitingFiles(this.dependencies.getWaitingFolderPath());
    this.files = await Promise.all(files.map((file) => this.describeFile(file)));
    this.records.forgetGone(recordsBefore, files);
    this.arrivedDownloads = this.arrivedDownloads.slice(arrivedDownloads.length);
    this.downloadedFiles = [...this.downloadedFiles, ...arrivedDownloads];
  }

  /** Returns the files that wait for a library, by album, as the pages show them. */
  describeFor(libraryId: string): WaitingFiles {
    const files = this.listFor(libraryId);
    return {
      count: files.length,
      sizeBytes: files.reduce((sizeBytes, file) => sizeBytes + file.sizeBytes, 0),
      albums: groupFilesByAlbum(files.map((file) => file.description)),
    };
  }

  /**
   * Returns the files that wait for a library, in the order they are sent.
   *
   * @param relativePaths Names the files wanted, by their paths below the waiting folder; all of them when
   *   null. One that doesn't wait (any more) is left out.
   */
  listFor(libraryId: string, relativePaths: readonly string[] | null = null): FileToSend[] {
    const wantedPaths = relativePaths && new Set(relativePaths);
    const choices = this.dependencies.getDestinationChoices();
    return this.files.filter(
      (file) =>
        (wantedPaths === null || wantedPaths.has(file.relativePath)) &&
        this.findWaitingLibraryIds(file, choices).includes(libraryId),
    );
  }

  /** Returns true while a file waits for a library. */
  isWaitingFor(libraryId: string, file: FileToSend): boolean {
    return this.findWaitingLibraryIds(file).includes(libraryId);
  }

  /** Returns the downloads whose files for a library are still to come, by their ids. */
  listDownloadIdsToCome(libraryId: string): string[] {
    const choices = this.dependencies.getDestinationChoices();
    return listDownloadsToCome(this.dependencies.getDownloads(), this.downloadedFiles)
      .filter((download) => findDestinationLibraryIds(download, choices).includes(libraryId))
      .map((download) => download.id);
  }

  /** Returns the downloads whose finished files took their places among the waiting ones, in that order. */
  getDownloadedFiles(): readonly DownloadedFile[] {
    return this.downloadedFiles;
  }

  /** Returns the files that wait for any library, as `toFileKey` names them. */
  listWaitingFileKeys(): ReadonlySet<string> {
    const choices = this.dependencies.getDestinationChoices();
    return new Set(
      this.files
        .filter((file) => this.findWaitingLibraryIds(file, choices).length > 0)
        .map(toFileKey),
    );
  }

  /** Returns true when the last reading found no file: the folder is empty, or out of reach for a moment. */
  isNoFileThere(): boolean {
    return this.files.length === 0;
  }

  /** Lets the finished file of a download for the MP3 libraries wait; the next reading takes it in. */
  noteDownloaded(download: Download, filePath: string): void {
    const relativePath = relative(this.dependencies.getWaitingFolderPath(), filePath);
    this.records.start(relativePath, download);
    this.arrivedDownloads = [...this.arrivedDownloads, { downloadId: download.id, relativePath }];
  }

  /** Notes which file a library copies now: its copy on the computer stays meanwhile. Null for none. */
  noteCopying(libraryId: string, file: WaitingFile | null): void {
    if (file === null) {
      this.copiedFilesByLibraryId.delete(libraryId);
    } else {
      this.copiedFilesByLibraryId.set(libraryId, file);
    }
  }

  /** Notes that a library has a file now: it doesn't wait for that library any more. */
  noteSent(libraryId: string, file: WaitingFile): void {
    this.noteCopying(libraryId, null);
    const { sentToLibraryIds } = this.records.read(file);
    this.records.change(file, { sentToLibraryIds: [...sentToLibraryIds, libraryId] });
  }

  /**
   * Takes files off a library's list without sending them. One that no other library waits for goes to the
   * Recycle Bin.
   */
  async decline(libraryId: string, relativePaths: readonly string[]): Promise<DeclineResult> {
    const result: DeclineResult = { declinedFiles: [], notDeletedCount: 0 };
    for (const file of this.listFor(libraryId, relativePaths)) {
      const isNeededElsewhere = this.findNeedingLibraryIds(file).some((id) => id !== libraryId);
      if (isNeededElsewhere || (await moveToRecycleBin([file.path])) === 0) {
        const { declinedByLibraryIds } = this.records.read(file);
        this.records.change(file, {
          declinedByLibraryIds: [...declinedByLibraryIds, libraryId],
          isDone: !isNeededElsewhere,
        });
        result.declinedFiles.push(file);
      } else {
        result.notDeletedCount++;
      }
    }
    return result;
  }

  /**
   * Lets the computer's copies go of the files that no library waits for any more (see
   * `decideComputerCopy`): after a sending, and when the libraries files go to have changed. A copy that
   * can't be removed stays; its file is done all the same.
   */
  async releaseUnneededFiles(): Promise<void> {
    for (const file of this.files) {
      const record = this.records.read(file);
      if (record.isDone || this.findNeedingLibraryIds(file).length > 0) {
        continue;
      }
      this.records.change(file, { isDone: true });
      switch (decideComputerCopy(record, this.dependencies.isComputerCopyRemoved())) {
        case "removed":
          await removeWaitingFile(file);
          break;
        case "recycled":
          await moveToRecycleBin([file.path]);
          break;
        case "kept":
          break;
      }
    }
  }

  /** Returns the ids of the libraries that need a file on the computer: it waits for them, or they copy it now. */
  private findNeedingLibraryIds(file: FileToSend): string[] {
    const copyingLibraryIds = [...this.copiedFilesByLibraryId]
      .filter(([, copiedFile]) => copiedFile.path === file.path)
      .map(([libraryId]) => libraryId);
    return [...this.findWaitingLibraryIds(file), ...copyingLibraryIds];
  }

  /** Returns the ids of the libraries a file waits for. */
  private findWaitingLibraryIds(
    file: FileToSend,
    choices: DestinationChoices = this.dependencies.getDestinationChoices(),
  ): string[] {
    const record = this.records.read(file);
    return findWaitingLibraryIds(
      record,
      findDestinationLibraryIds({ ...record, albumName: file.albumName }, choices),
    );
  }

  private async describeFile(file: WaitingFile): Promise<FileToSend> {
    const { relativePath, name, sizeBytes } = file;
    const tags = (await this.dependencies.tagReader.readTags(file)) ?? NO_SOUND_FILE_TAGS;
    return {
      ...file,
      albumName: findAlbumName({ relativePath, albumTag: tags.albumTag }),
      description: { relativePath, name, ...tags, plannedChanges: null, sizeBytes },
    };
  }
}
