import type { Mp3LibraryFile, WaitingFiles } from "@shared/mp3-library/mp3-library";
import { moveToRecycleBin } from "../files/recycle-bin";
import type { SettingsStore } from "../settings/settings-store";
import { groupFilesByAlbum } from "./mp3-library-albums";
import { SentFilesRecord } from "./sent-files-record";
import type { SoundTagReader } from "./sound-tag-reader";
import { getWaitingFileRelativePath, listWaitingFiles, type WaitingFile } from "./waiting-files";

/** What the files to send are read with. */
interface FilesToSendDependencies {
  settingsStore: SettingsStore;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
  tagReader: SoundTagReader;
}

/** The MP3 files that wait on the computer and weren't sent to the MP3 library yet. */
export class FilesToSend {
  private readonly sentFiles: SentFilesRecord;

  constructor(private readonly dependencies: FilesToSendDependencies) {
    this.sentFiles = new SentFilesRecord(dependencies.settingsStore);
  }

  /**
   * Lists the files, in the order they are sent.
   *
   * @param relativePaths Names the files wanted, by their paths below the waiting folder; all of them when
   *   null. One that doesn't wait (any more) is left out.
   */
  async list(relativePaths: readonly string[] | null = null): Promise<WaitingFile[]> {
    const waitingFiles = await listWaitingFiles(this.dependencies.getWaitingFolderPath());
    const files = this.sentFiles.leaveOutSent(waitingFiles);
    if (relativePaths === null) {
      return files;
    }
    const wantedPaths = new Set(relativePaths);
    return files.filter((file) => wantedPaths.has(getWaitingFileRelativePath(file)));
  }

  /** Describes the files as the pages show them, by album. */
  async describe(): Promise<WaitingFiles> {
    const files = await this.list();
    return {
      count: files.length,
      sizeBytes: files.reduce((sizeBytes, file) => sizeBytes + file.sizeBytes, 0),
      albums: groupFilesByAlbum(await Promise.all(files.map((file) => this.describeFile(file)))),
    };
  }

  /**
   * Moves files to the Recycle Bin without sending them, named by their paths below the waiting folder.
   * Returns how many couldn't be moved.
   */
  async delete(relativePaths: readonly string[]): Promise<number> {
    const files = await this.list(relativePaths);
    return moveToRecycleBin(files.map((file) => file.path));
  }

  /** Remembers that a file was sent, where its copy on the computer stays: it doesn't wait any more. */
  noteSent(file: WaitingFile): void {
    this.sentFiles.noteSent(file);
  }

  private async describeFile(file: WaitingFile): Promise<Mp3LibraryFile> {
    const tags = await this.dependencies.tagReader.readTags(file);
    return {
      relativePath: getWaitingFileRelativePath(file),
      name: file.name,
      ...tags,
      plannedChanges: null,
      sizeBytes: file.sizeBytes,
    };
  }
}

/** Returns the album a waiting file shows in, named by its path below the waiting folder; null when it doesn't wait. */
export function findWaitingFileAlbumName(
  waitingFiles: WaitingFiles,
  relativePath: string,
): string | null {
  const album = waitingFiles.albums.find((waitingAlbum) =>
    waitingAlbum.files.some((file) => file.relativePath === relativePath),
  );
  return album?.name ?? null;
}

/** Returns the waiting files without one that was just sent. */
export function leaveOutSentFile(waitingFiles: WaitingFiles, sentFile: WaitingFile): WaitingFiles {
  const sentPath = getWaitingFileRelativePath(sentFile);
  const albums = waitingFiles.albums
    .map((album) => ({
      ...album,
      files: album.files.filter((file) => file.relativePath !== sentPath),
    }))
    .filter((album) => album.files.length > 0);
  const files = albums.flatMap((album) => album.files);
  return {
    count: files.length,
    sizeBytes: files.reduce((sizeBytes, file) => sizeBytes + file.sizeBytes, 0),
    albums,
  };
}
