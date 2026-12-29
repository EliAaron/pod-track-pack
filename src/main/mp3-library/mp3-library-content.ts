import type { FileIdentity } from "@shared/mp3-library/file-key";
import {
  UNREAD_MP3_LIBRARY_LISTING,
  type ArrivedFile,
  type Mp3LibraryAlbum,
  type Mp3LibraryListing,
  type Mp3LibraryStatus,
  type OrganizingProgress,
} from "@shared/mp3-library/mp3-library";
import { PlainFailure } from "../failures/plain-failure";
import type { OpenedFile } from "../files/opened-file";
import type { FilesToSend } from "../files-to-send/files-to-send";
import { groupFilesByAlbum } from "../sound-files/album-grouping";
import { TimedProgress } from "../timing/timed-progress";
import { writeFileCount } from "./file-count";
import type { LibraryStorage } from "./library-kind";
import {
  copyFilesIntoMp3Library,
  type CopyingOptions,
  type FileToCopy,
} from "./mp3-library-copying";
import type { Mp3LibraryState } from "./mp3-library-state";
import type { SeenFiles } from "./seen-files";

/** What the content of an MP3 library is read and changed with. */
interface Mp3LibraryContentDependencies {
  state: Mp3LibraryState;
  /** Returns where the library's files are now: it can get another place. */
  getStorage: () => LibraryStorage;
  filesToSend: Pick<FilesToSend, "listWaitingFileKeys">;
  seenFiles: SeenFiles;
  /** Reads the waiting files and every library's status afresh, after a change of this one. */
  refreshAll: () => Promise<void>;
  /** Called when files may be sent that couldn't before: the library isn't busy any more, or has more room. */
  onReadyForFiles: () => void;
}

/** A listing of the library that runs now. */
interface RunningListing {
  /** The status's `contentRevision` when it began. */
  contentRevision: number;
  listing: Promise<Mp3LibraryListing>;
}

/**
 * What is in an MP3 library: lists it and notes what was seen there, deletes and organizes files, and takes
 * in the ones that are copied into it.
 */
export class Mp3LibraryContent {
  private runningListing: RunningListing | null = null;
  private areFilesComingIn = false;

  constructor(private readonly dependencies: Mp3LibraryContentDependencies) {}

  /** True while files are copied into the library: the copying then tells the free space. */
  get isFilling(): boolean {
    return this.areFilesComingIn;
  }

  /**
   * Returns what is in the library, by album; nothing while the library isn't connected. A call that comes
   * while a listing runs gets that one, unless the app changed something in the library since it began.
   */
  list(): Promise<Mp3LibraryListing> {
    const { contentRevision } = this.dependencies.state.status;
    if (this.runningListing?.contentRevision !== contentRevision) {
      const runningListing: RunningListing = {
        contentRevision,
        listing: this.read().finally(() => {
          if (this.runningListing === runningListing) {
            this.runningListing = null;
          }
        }),
      };
      this.runningListing = runningListing;
    }
    return this.runningListing.listing;
  }

  /**
   * Reads what is in the library now, also what was changed there outside the app a moment ago, and notes what
   * was seen in it.
   */
  async read(): Promise<Mp3LibraryListing> {
    const { state, getStorage, seenFiles } = this.dependencies;
    if (!state.isConnected) {
      return UNREAD_MP3_LIBRARY_LISTING;
    }
    const { id, contentRevision } = state.status;
    try {
      const { files, isWhole, unseenFiles = [] } = await getStorage().listFiles();
      const albums = groupFilesByAlbum(files);
      const isUnchanged =
        contentRevision === state.status.contentRevision && state.work !== "organizing";
      if (isWhole && isUnchanged) {
        this.noteSeenFiles(albums, unseenFiles);
      }
      return { albums, isWhole, goneFiles: seenFiles.listGoneFiles(id) };
    } catch (error) {
      // Usually the MP3 library was disconnected just now, which the next reading of the status shows
      console.warn("The MP3 library could not be listed.", error);
      return UNREAD_MP3_LIBRARY_LISTING;
    }
  }

  /** Returns true while the library is where it was last found. */
  isConnected(): Promise<boolean> {
    return this.dependencies.getStorage().isConnected();
  }

  /**
   * Opens one of the library's files to be read, by its path; returns null when the file is gone.
   *
   * @param stopSignal Fires when the user stops the copying it is opened for (see `LibraryStorage.openFile`).
   */
  openFile(relativePath: string, stopSignal?: AbortSignal): Promise<OpenedFile | null> {
    return this.dependencies.getStorage().openFile(relativePath, stopSignal);
  }

  /**
   * Deletes files the user named, by their paths in the library. Fails with a plain reason when some
   * couldn't be deleted, or the library was disconnected meanwhile.
   */
  async deleteFiles(relativePaths: readonly string[]): Promise<void> {
    const { state, refreshAll, onReadyForFiles } = this.dependencies;
    state.requireNotBusyWith("organizing", "transferring");
    const notDeletedCount = await this.removeFiles(relativePaths).finally(refreshAll);
    // The room this made may be what the marked files were held back for
    onReadyForFiles();
    if (notDeletedCount > 0) {
      throw new PlainFailure(
        `${writeFileCount(notDeletedCount)} couldn't be deleted from the MP3 library.`,
      );
    }
  }

  /**
   * Deletes files, named by their paths in the library, and returns how many couldn't be deleted. Fails with
   * a plain reason when the library isn't connected, or was disconnected meanwhile.
   */
  async removeFiles(relativePaths: readonly string[]): Promise<number> {
    const { state, getStorage } = this.dependencies;
    state.requireConnected();
    try {
      return await getStorage().deleteFiles(relativePaths);
    } finally {
      state.changeStatus({ contentRevision: state.nextContentRevision });
    }
  }

  /**
   * Deletes a file that another library has now, as it was moved there, and notes that: it doesn't count as
   * deleted by the user. Returns false when it couldn't be deleted. Fails as `removeFiles` does.
   */
  async removeMovedFile(file: FileIdentity & { relativePath: string }): Promise<boolean> {
    const { state, seenFiles } = this.dependencies;
    // Noted before as well: were the app to stop right after the deletion, the file would look deleted
    seenFiles.noteMoved(state.status.id, file);
    try {
      return (await this.removeFiles([file.relativePath])) === 0;
    } finally {
      // Noted again: a listing that ran meanwhile may have found it there. One that is still there after all
      // is found by the next listing
      seenFiles.noteMoved(state.status.id, file);
    }
  }

  /**
   * Makes the planned changes of the library's files (see `Mp3LibraryFile.plannedChanges`), so its folders
   * and file names match the files' tags as the organizing settings say. How far it is shows in the
   * status; a call while an organizing runs does nothing. Fails with a plain reason when some files
   * couldn't be changed, the library isn't connected, or it is busy.
   */
  async organizeFiles(): Promise<void> {
    const { state, refreshAll, onReadyForFiles } = this.dependencies;
    state.requireConnected();
    if (state.work === "organizing") {
      return;
    }
    state.startWork("organizing");
    let notChangedCount: number;
    try {
      notChangedCount = await this.runOrganizing();
    } finally {
      state.endWork();
      state.changeStatus({ organizing: null, contentRevision: state.nextContentRevision });
    }
    await refreshAll();
    onReadyForFiles();
    if (notChangedCount > 0) {
      throw new PlainFailure(`${writeFileCount(notChangedCount)} couldn't be organized.`);
    }
  }

  /**
   * Copies files into the library (see `copyFilesIntoMp3Library`). Each has to be noted with
   * `noteFileArrived` once it was copied.
   */
  async copyFilesIn<TFile extends FileToCopy>(
    files: readonly TFile[],
    options: CopyingOptions<TFile>,
  ): Promise<void> {
    const { state, getStorage } = this.dependencies;
    state.requireConnected();
    state.changeStatus({ arrivedFiles: [] });
    this.areFilesComingIn = true;
    try {
      await copyFilesIntoMp3Library(files, getStorage(), options);
    } finally {
      this.areFilesComingIn = false;
    }
  }

  /**
   * Shows a file that was just copied into the library, as a new one.
   *
   * @param otherChanges What else of the status changes with it, so the pages show all of it at once.
   */
  noteFileArrived(file: FileToCopy, otherChanges: Partial<Mp3LibraryStatus> = {}): void {
    const { state, seenFiles } = this.dependencies;
    seenFiles.noteArrived(state.status.id, file);
    const { sourceLibraryId, sourceRelativePath, relativePath, name, albumName, sizeBytes } = file;
    const arrivedFile: ArrivedFile = {
      sourceLibraryId,
      sourceRelativePath,
      relativePath,
      name,
      albumName,
      sizeBytes,
      arrivedAtRevision: state.nextContentRevision,
    };
    state.changeStatus({
      ...otherChanges,
      arrivedFiles: [...state.status.arrivedFiles, arrivedFile],
      contentRevision: state.nextContentRevision,
    });
  }

  /** Does one organizing; returns how many files couldn't be changed. */
  private async runOrganizing(): Promise<number> {
    const { state, getStorage } = this.dependencies;
    const storage = getStorage();
    if (storage.organizeFiles === undefined) {
      throw new PlainFailure("This MP3 library can't be organized.");
    }
    const timedProgress = new TimedProgress<Omit<OrganizingProgress, "times">>(
      (organizing) => organizing.doneFraction,
      (organizing) => state.changeStatus({ organizing }),
    );
    try {
      return await storage.organizeFiles((organizing) => timedProgress.note(organizing));
    } finally {
      timedProgress.stop();
    }
  }

  /**
   * Notes the files that a listing of the whole library found as seen in it, and those that it couldn't tell
   * of (see `StorageListing.unseenFiles`) as still there.
   */
  private noteSeenFiles(
    albums: readonly Mp3LibraryAlbum[],
    unseenFiles: readonly FileIdentity[],
  ): void {
    const { state, seenFiles, filesToSend } = this.dependencies;
    seenFiles.noteReading(
      state.status.id,
      [
        ...albums.flatMap(({ name: albumName, files }) =>
          files.map(({ name }) => ({ albumName, name })),
        ),
        ...unseenFiles,
      ],
      filesToSend.listWaitingFileKeys(),
    );
  }
}
