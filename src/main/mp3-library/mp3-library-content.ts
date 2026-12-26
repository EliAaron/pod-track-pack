import type { FileIdentity } from "@shared/mp3-library/file-key";
import {
  UNREAD_MP3_LIBRARY_LISTING,
  type ArrivedFile,
  type Mp3LibraryAlbum,
  type Mp3LibraryListing,
  type Mp3LibraryStatus,
  type OrganizingProgress,
} from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import { PlainFailure } from "../failures/plain-failure";
import type { FilesToSend } from "../files-to-send/files-to-send";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import { groupFilesByAlbum } from "../sound-files/album-grouping";
import type { SoundTagReader } from "../sound-files/sound-tag-reader";
import { TimedProgress } from "../timing/timed-progress";
import { writeFileCount } from "./file-count";
import {
  copyFilesIntoMp3Library,
  type CopyingOptions,
  type FileToCopy,
} from "./mp3-library-copying";
import {
  deleteMp3LibraryFiles,
  listMp3LibraryFiles,
  type Mp3LibraryFileReading,
} from "./mp3-library-files";
import { readMp3LibraryMarkerId } from "./mp3-library-marker";
import { organizeMp3LibraryFiles } from "./mp3-library-organizing";
import type { Mp3LibraryState } from "./mp3-library-state";
import { changeMp3Tags } from "./mp3-tag-changer";
import type { SeenFiles } from "./seen-files";

/** What the content of an MP3 library is read and changed with. */
interface Mp3LibraryContentDependencies {
  state: Mp3LibraryState;
  /** Returns the id in the marker file of the library's folder; null while none was chosen. */
  getMarkerId: () => string | null;
  filesToSend: Pick<FilesToSend, "listWaitingFileKeys">;
  seenFiles: SeenFiles;
  tagReader: SoundTagReader;
  /** Gives ffmpeg, which changes files' tags when they are organized. */
  helperPrograms: HelperProgramProvider;
  getOrganizingSettings: () => Mp3LibraryOrganizingSettings;
  /** Reads the waiting files and every library's status afresh, after a change of this one. */
  refreshAll: () => Promise<void>;
  /** Called when files may be sent that couldn't before: the library isn't busy any more, or has more room. */
  onReadyForFiles: () => void;
}

/** A listing of the library's folder that runs now. */
interface RunningListing {
  /** The status's `contentRevision` when it began. */
  contentRevision: number;
  listing: Promise<Mp3LibraryListing>;
}

/**
 * What is in an MP3 library's folder: lists it and notes what was seen there, deletes and organizes files,
 * and takes in the ones that are copied into it.
 */
export class Mp3LibraryContent {
  private runningListing: RunningListing | null = null;
  private areFilesComingIn = false;

  constructor(private readonly dependencies: Mp3LibraryContentDependencies) {}

  /** True while files are copied into the folder: the copying then tells the free space. */
  get isFilling(): boolean {
    return this.areFilesComingIn;
  }

  /**
   * Returns what is in the library's folder, by album; nothing while the library isn't connected. A call
   * that comes while a listing runs gets that one, unless the folder may have changed since it began.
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

  /** Reads what is in the library's folder now, and notes what was seen in it. */
  async read(): Promise<Mp3LibraryListing> {
    const { state, seenFiles } = this.dependencies;
    const { id, folderPath, contentRevision } = state.status;
    if (folderPath === null) {
      return UNREAD_MP3_LIBRARY_LISTING;
    }
    try {
      const { files, isWhole } = await listMp3LibraryFiles(folderPath, this.createFileReading());
      const albums = groupFilesByAlbum(files);
      // A library that was disconnected meanwhile has files that weren't found
      const isWholeStill = isWhole && (await this.isConnected(folderPath));
      const isUnchanged =
        contentRevision === state.status.contentRevision && state.work !== "organizing";
      if (isWholeStill && isUnchanged) {
        this.noteSeenFiles(albums);
      }
      return { albums, isWhole: isWholeStill, goneFiles: seenFiles.listGoneFiles(id) };
    } catch (error) {
      // Usually the MP3 library was disconnected just now, which the next reading of the status shows
      console.warn("The MP3 library's folder could not be listed.", error);
      return UNREAD_MP3_LIBRARY_LISTING;
    }
  }

  /** Returns true while the library's folder is where it was last found (or at the given path). */
  async isConnected(folderPath = this.dependencies.state.status.folderPath): Promise<boolean> {
    return (
      folderPath !== null &&
      (await readMp3LibraryMarkerId(folderPath)) === this.dependencies.getMarkerId()
    );
  }

  /**
   * Deletes files the user named, by their paths below the library's folder. Fails with a plain reason when
   * some couldn't be deleted, or the library was disconnected meanwhile.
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
   * Deletes files, named by their paths below the library's folder, and returns how many couldn't be
   * deleted. Fails with a plain reason when the library was disconnected meanwhile.
   */
  async removeFiles(relativePaths: readonly string[]): Promise<number> {
    const { state } = this.dependencies;
    const notDeletedCount = await deleteMp3LibraryFiles(state.requireFolderPath(), relativePaths);
    state.changeStatus({ contentRevision: state.nextContentRevision });
    if (!(await this.isConnected())) {
      // The files of an MP3 library that is gone look deleted, but they are still on it
      throw new PlainFailure("Disconnected during the deletion.");
    }
    return notDeletedCount;
  }

  /**
   * Deletes a file that another library has now, as it was moved there, and notes that: it doesn't count as
   * deleted by the user. Returns false when it couldn't be deleted.
   */
  async removeMovedFile(file: FileIdentity & { relativePath: string }): Promise<boolean> {
    const { state, seenFiles } = this.dependencies;
    // Noted before as well: were the app to stop right after the deletion, the file would look deleted
    seenFiles.noteMoved(state.status.id, file);
    const folderPath = state.requireFolderPath();
    const notDeletedCount = await deleteMp3LibraryFiles(folderPath, [file.relativePath]);
    // Noted again: a listing that ran meanwhile may have found it there. One that is still there after all
    // is found by the next listing
    seenFiles.noteMoved(state.status.id, file);
    state.changeStatus({ contentRevision: state.nextContentRevision });
    // A file of a library that was disconnected looks deleted too
    return notDeletedCount === 0 && (await this.isConnected(folderPath));
  }

  /**
   * Makes the planned changes of the library's files (see `Mp3LibraryFile.plannedChanges`), so its folders
   * and file names match the files' tags as the organizing settings say. How far it is shows in the
   * status; a call while an organizing runs does nothing. Fails with a plain reason when some files
   * couldn't be changed, the library isn't connected, or it is busy.
   */
  async organizeFiles(): Promise<void> {
    const { state, refreshAll, onReadyForFiles } = this.dependencies;
    const folderPath = state.requireFolderPath();
    if (state.work === "organizing") {
      return;
    }
    state.startWork("organizing");
    let notChangedCount: number;
    try {
      notChangedCount = await this.runOrganizing(folderPath);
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
   * Copies files into the library's folder (see `copyFilesIntoMp3Library`). Each has to be noted with
   * `noteFileArrived` once it was copied.
   */
  async copyFilesIn<TFile extends FileToCopy>(
    files: readonly TFile[],
    options: CopyingOptions<TFile>,
  ): Promise<void> {
    const { state } = this.dependencies;
    const folderPath = state.requireFolderPath();
    state.changeStatus({ arrivedFiles: [] });
    this.areFilesComingIn = true;
    try {
      await copyFilesIntoMp3Library(files, folderPath, options);
    } finally {
      this.areFilesComingIn = false;
    }
  }

  /**
   * Shows a file that was just copied into the library's folder in the library, as a new one.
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
  private async runOrganizing(folderPath: string): Promise<number> {
    const { state, helperPrograms } = this.dependencies;
    const { files } = await listMp3LibraryFiles(folderPath, this.createFileReading());
    const timedProgress = new TimedProgress<Omit<OrganizingProgress, "times">>(
      (organizing) => organizing.doneFraction,
      (organizing) => state.changeStatus({ organizing }),
    );
    try {
      return await organizeMp3LibraryFiles(files, {
        mp3LibraryFolderPath: folderPath,
        changeTags: async (filePath, changes, onWrittenBytes) => {
          const ffmpegPath = await helperPrograms.getProgramPath("ffmpeg");
          await changeMp3Tags(ffmpegPath, filePath, { changes, onWrittenBytes });
        },
        onProgress: (organizing) => timedProgress.note(organizing),
      });
    } finally {
      timedProgress.stop();
    }
  }

  /** Notes the files that a listing of the whole folder found as seen in the library. */
  private noteSeenFiles(albums: readonly Mp3LibraryAlbum[]): void {
    const { state, seenFiles, filesToSend } = this.dependencies;
    seenFiles.noteReading(
      state.status.id,
      albums.flatMap(({ name: albumName, files }) =>
        files.map(({ name }) => ({ albumName, name })),
      ),
      filesToSend.listWaitingFileKeys(),
    );
  }

  /** How the library's files are read now: with the tag reader, and the organizing settings as they are. */
  private createFileReading(): Mp3LibraryFileReading {
    const { tagReader, getOrganizingSettings } = this.dependencies;
    return { tagReader, organizingSettings: getOrganizingSettings() };
  }
}
