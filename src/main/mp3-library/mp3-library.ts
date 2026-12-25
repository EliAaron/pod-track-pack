import type { Download, DownloadsStatus } from "@shared/downloads/download";
import type { Unsubscribe } from "@shared/ipc/subscription";
import {
  readSendingDoneFraction,
  UNKNOWN_MP3_LIBRARY_STATUS,
  type Mp3LibraryAlbum,
  type Mp3LibraryFile,
  type Mp3LibraryStatus,
  type OrganizingProgress,
  type RememberedDriveSpace,
  type SendingProgress,
  type SentFile,
  type WaitingFiles,
} from "@shared/mp3-library/mp3-library";
import {
  mp3LibraryOrganizingSettingsSection,
  mp3LibrarySendingSettingsSection,
} from "@shared/mp3-library/mp3-library-settings";
import {
  isWaitingFileSentWhenReady,
  keepMarksOf,
  leaveMarkedFiles,
  listDownloadsToCome,
  markFiles,
  moveMarkToFile,
  type DownloadedFile,
  type FilesToSendSelection,
  type SendWhenReadyMarks,
} from "@shared/mp3-library/send-when-ready";
import { Listeners } from "../events/listeners";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import { areFoldersApart } from "../files/folder-relations";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { SettingsStore } from "../settings/settings-store";
import { TimedProgress } from "../timing/timed-progress";
import {
  readChosenMp3LibraryFolder,
  saveChosenMp3LibraryFolder,
  type ChosenMp3LibraryFolder,
} from "./chosen-mp3-library-folder";
import { readDriveSpace, type DriveSpace } from "./drive-space";
import { changeMp3Tags } from "./mp3-tag-changer";
import {
  deleteMp3LibraryFiles,
  listMp3LibraryAlbums,
  listMp3LibraryFiles,
  type Mp3LibraryFileReading,
} from "./mp3-library-files";
import { Mp3LibraryFinder } from "./mp3-library-finder";
import { markMp3LibraryFolder } from "./mp3-library-marker";
import { organizeMp3LibraryFiles } from "./mp3-library-organizing";
import { joinDrivePath, splitDrivePath } from "./mp3-library-paths";
import { sendFilesToMp3Library, type SendingReport } from "./mp3-library-sending";
import { FilesToSend, findWaitingFileAlbumName, leaveOutSentFile } from "./files-to-send";
import { RememberedDriveSpaceRecord } from "./remembered-drive-space";
import { SendWhenReadyRecord } from "./send-when-ready-record";
import { SoundTagReader } from "./sound-tag-reader";
import {
  getWaitingFileRelativePath,
  toWaitingFileRelativePath,
  type WaitingFile,
} from "./waiting-files";

/** How often the MP3 library is looked for and its status read again. */
const REFRESH_INTERVAL_MILLISECONDS = 4000;

/** What is said when the marked files aren't sent by themselves because they don't all fit. */
const TOO_MUCH_TO_SEND_REASON = "Not sent automatically: not enough free space in the MP3 library.";

const NOT_CONNECTED_REASON = "MP3 library not connected.";

const DISCONNECTED_WHILE_DELETING_REASON = "The MP3 library was disconnected during the deletion.";

const SENDING_UNDER_WAY_REASON = "Sending is in progress. Organize once it is done.";

const DELETING_WHILE_SENDING_REASON = "Sending is in progress. Delete once it is done.";

const ORGANIZING_UNDER_WAY_REASON = "Organizing is in progress. Try again once it is done.";

/**
 * What is said when the MP3 library's folder and the waiting folder are the same one or lie in each other:
 * sending would then copy files onto themselves.
 */
const FOLDERS_NOT_APART_REASON =
  "The MP3 library folder and the Files to send folder must be separate.";

/** What the MP3 library needs from the rest of the app. */
interface Mp3LibraryDependencies {
  settingsStore: SettingsStore;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
  /** Gives ffmpeg, which changes files' tags when they are organized. */
  helperPrograms: HelperProgramProvider;
  /**
   * The downloads: one for the MP3 library can be marked before its file is there, and its finished file
   * joins the waiting files.
   */
  downloads: {
    getStatus(): Pick<DownloadsStatus, "downloads">;
    subscribeToFinished(listener: (download: Download) => void): Unsubscribe;
  };
}

/** What a reading of the waiting folder found. */
interface WaitingFilesReading {
  waitingFiles: WaitingFiles;
  /** The finished downloads whose files the reading has: they take their places with it. */
  arrivedDownloads: readonly DownloadedFile[];
}

/**
 * The MP3 library: the folder the MP3 files are sent to (on an MP3 player, a memory card, or the
 * computer). Finds it at whatever drive letter by the marker file in its chosen folder, keeps its status
 * for the pages (connected, room, files waiting, sending, organizing), sends the waiting files to it (by
 * themselves the ones marked "Send when ready"), and lists, organizes, and deletes what is in it.
 */
export class Mp3Library {
  private status: Mp3LibraryStatus = UNKNOWN_MP3_LIBRARY_STATUS;
  private readonly statusListeners = new Listeners<Mp3LibraryStatus>();
  private readonly finder = new Mp3LibraryFinder();
  private readonly tagReader = new SoundTagReader();
  private readonly filesToSend: FilesToSend;
  private readonly sendWhenReady: SendWhenReadyRecord;
  private readonly rememberedSpace: RememberedDriveSpaceRecord;
  /** The finished downloads whose files no reading of the waiting folder has taken in yet. */
  private arrivedDownloads: DownloadedFile[] = [];
  /** The reading of the status that runs now, if one does. */
  private runningRefresh: Promise<void> | null = null;
  private isSending = false;
  /** True when files were to be sent while a sending or an organizing ran: they are sent after it. */
  private isSendingWantedAgain = false;
  private isOrganizing = false;
  /** How many files were sent in this run of the app. */
  private sentFileCount = 0;

  constructor(private readonly dependencies: Mp3LibraryDependencies) {
    const { settingsStore, downloads } = dependencies;
    this.filesToSend = new FilesToSend({ ...dependencies, tagReader: this.tagReader });
    this.sendWhenReady = new SendWhenReadyRecord(settingsStore);
    this.rememberedSpace = new RememberedDriveSpaceRecord(settingsStore);
    // What Organize would change shows in the MP3 library's list, which is read again when the rules change
    settingsStore.onSectionSaved(mp3LibraryOrganizingSettingsSection.name, () =>
      this.changeStatus({ contentRevision: this.status.contentRevision + 1 }),
    );
    // Switching `Send automatically` marks every file to send, or none
    settingsStore.onSectionSaved(mp3LibrarySendingSettingsSection.name, () => {
      this.changeMarks((marks) => marks);
      this.sendMarkedFilesIfReady();
    });
    downloads.subscribeToFinished((download) => this.noteDownloadFinished(download));
  }

  /** Starts looking for the MP3 library, now and every few seconds while the app runs. */
  start(): void {
    void this.refresh();
    setInterval(() => void this.refresh(), REFRESH_INTERVAL_MILLISECONDS);
  }

  /** Returns the MP3 library's status as last read. */
  getStatus(): Mp3LibraryStatus {
    return this.status;
  }

  /** Calls the listener with the status whenever it changes. */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  /**
   * Makes a folder the MP3 library's: marks it with the marker file and remembers it. Fails with a plain
   * reason when the folder can't be the MP3 library's.
   */
  async chooseFolder(folderPath: string): Promise<void> {
    const drivePath = splitDrivePath(folderPath);
    if (drivePath === null) {
      throw new PlainFailure("The MP3 library folder must be on a drive with a letter.");
    }
    if (!areFoldersApart(folderPath, this.dependencies.getWaitingFolderPath())) {
      throw new PlainFailure(FOLDERS_NOT_APART_REASON);
    }
    const markerId = await markMp3LibraryFolder(folderPath).catch((error: unknown) => {
      throw new PlainFailure("The app can't write to this folder.", {
        cause: error,
      });
    });
    const { driveLetter, pathBelowDrive } = drivePath;
    saveChosenMp3LibraryFolder(this.dependencies.settingsStore, { markerId, pathBelowDrive });
    this.changeStatus({
      chosenPathBelowDrive: pathBelowDrive,
      folderPath: joinDrivePath(driveLetter, pathBelowDrive),
      sendingFailureReason: null,
      // The files sent before are another folder's
      sentFiles: [],
      contentRevision: this.status.contentRevision + 1,
    });
    await this.refreshAfterChange();
    this.sendMarkedFilesIfReady();
  }

  /**
   * Sends waiting files to the MP3 library now, named by their paths below the waiting folder (all of
   * them when null), in order, until all are sent or one can't be. Nothing is sent while the MP3 library
   * isn't connected, or while a sending or an organizing runs. How it goes and how it ended show in the
   * status.
   */
  async sendFiles(relativePaths: readonly string[] | null): Promise<void> {
    const { folderPath, waitingFiles } = this.status;
    const sentPaths =
      relativePaths ??
      waitingFiles.albums.flatMap((album) => album.files.map((file) => file.relativePath));
    if (folderPath !== null && sentPaths.length > 0) {
      await this.sendWaitingFiles(sentPaths, () => true);
    }
  }

  /**
   * Marks files of the To send list "Send when ready", or takes their marks back. A marked file is sent
   * by itself once it is downloaded and the MP3 library is connected: at once when both already are. One
   * whose mark is taken back waits until it is sent by hand; one that is being copied is still sent.
   */
  setFilesSentWhenReady(files: FilesToSendSelection, isSentWhenReady: boolean): void {
    const namedFiles = this.resolveFilesToSend(files);
    this.changeMarks((marks) => markFiles(marks, namedFiles, isSentWhenReady));
    if (isSentWhenReady) {
      this.sendMarkedFilesIfReady();
    }
  }

  /**
   * Sends waiting files to the MP3 library, named by their paths below the waiting folder, in order, until
   * all are sent or one can't be; one that isn't wanted any more when its turn comes is left out. A call
   * while a sending or an organizing runs does nothing.
   */
  private async sendWaitingFiles(
    relativePaths: readonly string[],
    isStillWanted: (relativePath: string) => boolean,
  ): Promise<void> {
    if (this.isSending || this.isOrganizing) {
      return;
    }
    this.isSending = true;
    this.changeStatus({ sentFiles: [] });
    let failureReason: string | null;
    try {
      failureReason = await this.runSending(relativePaths, isStillWanted);
    } finally {
      this.isSending = false;
    }
    this.changeStatus({
      sending: null,
      sendingFailureReason: failureReason,
      contentRevision: this.status.contentRevision + 1,
    });
    await this.refreshAfterChange();
    const isSentAgain = this.isSendingWantedAgain && failureReason === null;
    this.isSendingWantedAgain = false;
    if (isSentAgain) {
      this.sendMarkedFilesIfReady();
    }
  }

  /**
   * Moves waiting files to the Recycle Bin without sending them, named by their paths below the waiting
   * folder. Fails with a plain reason when some couldn't be.
   */
  async deleteWaitingFiles(relativePaths: readonly string[]): Promise<void> {
    if (this.isSending) {
      throw new PlainFailure(DELETING_WHILE_SENDING_REASON);
    }
    const notDeletedCount = await this.filesToSend.delete(relativePaths);
    await this.refreshAfterChange();
    if (notDeletedCount > 0) {
      throw new PlainFailure(
        notDeletedCount === 1
          ? "1 file couldn't be deleted from the computer."
          : `${notDeletedCount} files couldn't be deleted from the computer.`,
      );
    }
  }

  /** Returns what is in the MP3 library's folder, by album; nothing while the MP3 library isn't connected. */
  async listAlbums(): Promise<Mp3LibraryAlbum[]> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      return [];
    }
    try {
      return await listMp3LibraryAlbums(folderPath, this.createFileReading());
    } catch (error) {
      // Usually the MP3 library was disconnected just now, which the next reading of the status shows
      console.warn("The MP3 library's folder could not be listed.", error);
      return [];
    }
  }

  /**
   * Deletes files from the MP3 library, named by their paths below its folder. Fails with a plain reason when
   * some couldn't be deleted, or the MP3 library was disconnected meanwhile.
   */
  async deleteFiles(relativePaths: readonly string[]): Promise<void> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      throw new PlainFailure(NOT_CONNECTED_REASON);
    }
    if (this.isOrganizing) {
      throw new PlainFailure(ORGANIZING_UNDER_WAY_REASON);
    }
    const notDeletedCount = await deleteMp3LibraryFiles(folderPath, relativePaths);
    this.changeStatus({ contentRevision: this.status.contentRevision + 1 });
    await this.refreshAfterChange();
    if (this.status.folderPath === null) {
      // The files of an MP3 library that is gone look deleted, but they are still on it
      throw new PlainFailure(DISCONNECTED_WHILE_DELETING_REASON);
    }
    // The room this made may be what the marked files were held back for
    this.sendMarkedFilesIfReady();
    if (notDeletedCount > 0) {
      throw new PlainFailure(
        notDeletedCount === 1
          ? "1 file couldn't be deleted from the MP3 library."
          : `${notDeletedCount} files couldn't be deleted from the MP3 library.`,
      );
    }
  }

  /**
   * Makes the planned changes of the MP3 library's files (see `Mp3LibraryFile.plannedChanges`), so its
   * folders and file names match the files' tags as the organizing settings say. How far it is shows in the status; a
   * call while an organizing runs does nothing. Fails with a plain reason when some files couldn't be
   * changed, the MP3 library isn't connected, or files are being sent to it.
   */
  async organizeFiles(): Promise<void> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      throw new PlainFailure(NOT_CONNECTED_REASON);
    }
    if (this.isSending) {
      throw new PlainFailure(SENDING_UNDER_WAY_REASON);
    }
    if (this.isOrganizing) {
      return;
    }
    this.isOrganizing = true;
    let notChangedCount: number;
    try {
      notChangedCount = await this.runOrganizing(folderPath);
    } finally {
      this.isOrganizing = false;
      this.changeStatus({ organizing: null, contentRevision: this.status.contentRevision + 1 });
    }
    await this.refreshAfterChange();
    // Files that were to be sent meanwhile are sent now
    this.isSendingWantedAgain = false;
    this.sendMarkedFilesIfReady();
    if (notChangedCount > 0) {
      throw new PlainFailure(
        notChangedCount === 1
          ? "1 file couldn't be organized."
          : `${notChangedCount} files couldn't be organized.`,
      );
    }
  }

  /** Does one organizing; returns how many files couldn't be changed. */
  private async runOrganizing(folderPath: string): Promise<number> {
    const files = await listMp3LibraryFiles(folderPath, this.createFileReading());
    const timedProgress = new TimedProgress<Omit<OrganizingProgress, "times">>(
      (organizing) => organizing.doneFraction,
      (organizing) => this.changeStatus({ organizing }),
    );
    try {
      return await organizeMp3LibraryFiles(files, {
        mp3LibraryFolderPath: folderPath,
        changeTags: async (filePath, changes, onWrittenBytes) => {
          const ffmpegPath = await this.dependencies.helperPrograms.getProgramPath("ffmpeg");
          await changeMp3Tags(ffmpegPath, filePath, { changes, onWrittenBytes });
        },
        onProgress: (organizing) => timedProgress.note(organizing),
      });
    } finally {
      timedProgress.stop();
    }
  }

  /** How the MP3 library's files are read now: with the tag reader, and the organizing settings as they are. */
  private createFileReading(): Mp3LibraryFileReading {
    return {
      tagReader: this.tagReader,
      organizingSettings: this.dependencies.settingsStore.loadSection(
        mp3LibraryOrganizingSettingsSection,
      ),
    };
  }

  /** Sends the named waiting files; returns why not everything was sent, in plain words, or null when it was. */
  private async runSending(
    relativePaths: readonly string[],
    isStillWanted: (relativePath: string) => boolean,
  ): Promise<string | null> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      return NOT_CONNECTED_REASON;
    }
    if (!areFoldersApart(folderPath, this.dependencies.getWaitingFolderPath())) {
      return FOLDERS_NOT_APART_REASON;
    }
    const files = await this.filesToSend.list(relativePaths);
    const { isComputerCopyRemoved } = this.dependencies.settingsStore.loadSection(
      mp3LibrarySendingSettingsSection,
    );
    const timedProgress = new TimedProgress<SendingReport>(
      readSendingDoneFraction,
      ({ freeBytes, ...sending }) => this.showSending(sending, freeBytes),
    );
    try {
      await sendFilesToMp3Library(files, folderPath, {
        isComputerCopyRemoved,
        isStillWanted: (file) => isStillWanted(getWaitingFileRelativePath(file)),
        onProgress: (sending) => timedProgress.note(sending),
        onFileSent: (file, isComputerCopyLeft) => this.noteFileSent(file, isComputerCopyLeft),
      });
      return null;
    } catch (error) {
      if (!(error instanceof PlainFailure)) {
        console.error("Sending to the MP3 library failed.", error);
      }
      return describeFailure(error);
    } finally {
      timedProgress.stop();
    }
  }

  /** Shows how far the sending is, with the free space as far as its copying is. */
  private showSending(sending: SendingProgress, freeBytes: number | null): void {
    const isConnected = this.status.folderPath !== null;
    this.changeStatus({
      sending,
      sendingFailureReason: null,
      freeBytes: isConnected ? freeBytes : null,
    });
  }

  /** Shows a file that was just sent in the MP3 library, as a new one, instead of among the waiting ones. */
  private noteFileSent(file: WaitingFile, isComputerCopyLeft: boolean): void {
    if (isComputerCopyLeft) {
      this.filesToSend.noteSent(file);
    }
    this.sentFileCount += 1;
    const { waitingFiles, sentFiles } = this.status;
    const relativePath = getWaitingFileRelativePath(file);
    const contentRevision = this.status.contentRevision + 1;
    const sentFile: SentFile = {
      relativePath,
      name: file.name,
      albumName: findWaitingFileAlbumName(waitingFiles, relativePath) ?? file.albumFolderName,
      sizeBytes: file.sizeBytes,
      sentAtRevision: contentRevision,
    };
    this.changeStatus({
      waitingFiles: leaveOutSentFile(waitingFiles, file),
      // Nothing is kept of its mark: a later file of its name starts anew
      sendWhenReady: this.sendWhenReady.change((marks) =>
        markFiles(
          marks,
          { relativePaths: [relativePath], downloadIds: [] },
          marks.isMarkedByDefault,
        ),
      ),
      sentFiles: [...sentFiles, sentFile],
      contentRevision,
    });
  }

  /**
   * Sends the waiting files that are marked "Send when ready", without being asked, while the MP3 library is
   * connected and they all fit; when they don't fit, says so instead of sending a part.
   */
  private sendMarkedFilesIfReady(): void {
    const markedFiles = this.listMarkedWaitingFiles();
    if (this.status.folderPath === null || markedFiles.length === 0) {
      return;
    }
    if (this.isSending || this.isOrganizing) {
      this.isSendingWantedAgain = true;
    } else if (this.isMoreMarkedThanFits()) {
      this.changeStatus({ sendingFailureReason: TOO_MUCH_TO_SEND_REASON });
    } else {
      // A file whose mark is taken back before its turn is left out
      void this.sendWaitingFiles(
        markedFiles.map((file) => file.relativePath),
        (relativePath) => isWaitingFileSentWhenReady(this.status.sendWhenReady, relativePath),
      );
    }
  }

  /** Returns the waiting files that are marked "Send when ready", in the order they are sent. */
  private listMarkedWaitingFiles(): Mp3LibraryFile[] {
    const { waitingFiles, sendWhenReady } = this.status;
    return leaveMarkedFiles(
      waitingFiles.albums.flatMap((album) => album.files),
      sendWhenReady,
    );
  }

  /** True when the marked waiting files take more than the MP3 library's free space (as far as it is known). */
  private isMoreMarkedThanFits(): boolean {
    const markedBytes = this.listMarkedWaitingFiles().reduce(
      (sizeBytes, file) => sizeBytes + file.sizeBytes,
      0,
    );
    return this.status.freeBytes !== null && markedBytes > this.status.freeBytes;
  }

  /** Changes the "Send when ready" marks, keeps them, and shows them. */
  private changeMarks(changeMarks: (marks: SendWhenReadyMarks) => SendWhenReadyMarks): void {
    this.changeStatus({ sendWhenReady: this.sendWhenReady.change(changeMarks) });
    this.dropOutdatedTooMuchReason();
  }

  /**
   * Returns the files a request names as they are now: a download whose file has taken its place
   * meanwhile is named by its file.
   */
  private resolveFilesToSend(files: FilesToSendSelection): FilesToSendSelection {
    const pathsByDownloadId = new Map(
      this.status.downloadedFiles.map((file) => [file.downloadId, file.relativePath]),
    );
    return {
      relativePaths: [
        ...files.relativePaths,
        ...files.downloadIds.flatMap((downloadId) => pathsByDownloadId.get(downloadId) ?? []),
      ],
      downloadIds: files.downloadIds.filter((downloadId) => !pathsByDownloadId.has(downloadId)),
    };
  }

  /** Returns all the files to send: the waiting ones, and the downloads whose files are still to come. */
  private listFilesToSend(
    waitingFiles: WaitingFiles,
    downloadedFiles: readonly DownloadedFile[],
  ): FilesToSendSelection {
    const { downloads } = this.dependencies.downloads.getStatus();
    return {
      relativePaths: waitingFiles.albums.flatMap((album) =>
        album.files.map((file) => file.relativePath),
      ),
      downloadIds: listDownloadsToCome(downloads, downloadedFiles).map((download) => download.id),
    };
  }

  /**
   * Lets the finished file of a download for the MP3 library join the waiting files, with the next reading
   * of the waiting folder (see `takeInWaitingFiles`).
   */
  private noteDownloadFinished(download: Download): void {
    if (download.form !== "sound" || download.filePath === null) {
      return;
    }
    this.arrivedDownloads.push({
      downloadId: download.id,
      relativePath: toWaitingFileRelativePath(
        this.dependencies.getWaitingFolderPath(),
        download.filePath,
      ),
    });
    void this.refreshAfterChange();
  }

  /** Reads the status again. A call that comes while a reading runs gets that one instead. */
  private refresh(): Promise<void> {
    this.runningRefresh ??= this.readStatus()
      .catch((error: unknown) =>
        console.error("The MP3 library's status could not be read.", error),
      )
      .finally(() => {
        this.runningRefresh = null;
      });
    return this.runningRefresh;
  }

  /** Reads the status afresh: after any reading that runs now, which may have begun before the change. */
  private async refreshAfterChange(): Promise<void> {
    await this.runningRefresh;
    await this.refresh();
  }

  /** Looks for the MP3 library, and reads its room and the files that wait. */
  private async readStatus(): Promise<void> {
    const chosenFolder = readChosenMp3LibraryFolder(this.dependencies.settingsStore);
    const wasConnected = this.status.folderPath !== null;
    const folderPath = chosenFolder
      ? await this.finder.find(chosenFolder, this.status.folderPath)
      : null;
    const space = folderPath === null ? null : await readDriveSpace(folderPath);
    const reading = await this.readWaitingFiles();
    const isJustConnected = folderPath !== null && !wasConnected;
    this.changeStatus({
      isKnown: true,
      chosenPathBelowDrive: chosenFolder?.pathBelowDrive ?? null,
      folderPath,
      freeBytes: this.pickFreeBytes(space),
      totalBytes: space?.totalBytes ?? null,
      rememberedSpace: this.updateRememberedSpace(chosenFolder, space),
      ...(reading ? this.takeInWaitingFiles(reading) : {}),
      contentRevision: this.status.contentRevision + (isJustConnected ? 1 : 0),
      // What an earlier sending ended with says nothing about the MP3 library connected now
      ...(isJustConnected ? { sendingFailureReason: null } : {}),
    });
    this.dropOutdatedTooMuchReason();
    if (isJustConnected || (reading !== null && reading.arrivedDownloads.length > 0)) {
      this.sendMarkedFilesIfReady();
    }
  }

  /**
   * Returns the free space to show: as just read, but during a sending what the sending tells (see
   * `SendingReport.freeBytes`). Null while the MP3 library isn't connected.
   */
  private pickFreeBytes(space: DriveSpace | null): number | null {
    if (space === null) {
      return null;
    }
    return (this.isSending ? this.status.freeBytes : null) ?? space.freeBytes;
  }

  /**
   * Remembers the room of the connected MP3 library as just read; returns the room it had when last
   * connected while it isn't (or can't be read), null otherwise.
   */
  private updateRememberedSpace(
    chosenFolder: ChosenMp3LibraryFolder | null,
    space: DriveSpace | null,
  ): RememberedDriveSpace | null {
    if (chosenFolder === null) {
      return null;
    }
    if (space !== null) {
      this.rememberedSpace.note(chosenFolder.markerId, space);
      return null;
    }
    this.rememberedSpace.keepLatest();
    return this.rememberedSpace.read(chosenFolder.markerId);
  }

  /**
   * Reads the files that wait, with the downloads finished before the reading, whose files it has. Null
   * when a file was sent during the reading: the status has the waiting files as they are now.
   */
  private async readWaitingFiles(): Promise<WaitingFilesReading | null> {
    const sentFileCountBefore = this.sentFileCount;
    const arrivedDownloads = [...this.arrivedDownloads];
    const waitingFiles = await this.filesToSend.describe();
    return this.sentFileCount === sentFileCountBefore ? { waitingFiles, arrivedDownloads } : null;
  }

  /**
   * Returns what a reading of the waiting folder changes in the status: the waiting files, the downloads
   * whose files have taken their places among them, each file marked as its download was, and the marks
   * without what they kept of files that are gone.
   */
  private takeInWaitingFiles({
    waitingFiles,
    arrivedDownloads,
  }: WaitingFilesReading): Pick<
    Mp3LibraryStatus,
    "waitingFiles" | "downloadedFiles" | "sendWhenReady"
  > {
    this.arrivedDownloads = this.arrivedDownloads.slice(arrivedDownloads.length);
    const downloadedFiles = [...this.status.downloadedFiles, ...arrivedDownloads];
    const filesToSend = this.listFilesToSend(waitingFiles, downloadedFiles);
    const sendWhenReady = this.sendWhenReady.change((marks) => {
      const movedMarks = arrivedDownloads.reduce(moveMarkToFile, marks);
      // No file listed may mean the waiting folder is out of reach for a moment: nothing is forgotten then
      const knownPaths =
        waitingFiles.count > 0 ? filesToSend.relativePaths : movedMarks.exceptions.relativePaths;
      return keepMarksOf(movedMarks, { ...filesToSend, relativePaths: knownPaths });
    });
    return { waitingFiles, downloadedFiles, sendWhenReady };
  }

  /** Takes back the note that the marked files don't fit, once they do (or none is marked any more). */
  private dropOutdatedTooMuchReason(): void {
    const isNoteShown = this.status.sendingFailureReason === TOO_MUCH_TO_SEND_REASON;
    if (isNoteShown && !this.isMoreMarkedThanFits()) {
      this.changeStatus({ sendingFailureReason: null });
    }
  }

  /** Changes parts of the status and tells the listeners, unless nothing is different. */
  private changeStatus(changes: Partial<Mp3LibraryStatus>): void {
    const changedStatus = { ...this.status, ...changes };
    if (JSON.stringify(changedStatus) === JSON.stringify(this.status)) {
      return;
    }
    this.status = changedStatus;
    this.statusListeners.notify(changedStatus);
  }
}
