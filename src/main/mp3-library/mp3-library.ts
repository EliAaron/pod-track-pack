import {
  isMoreWaitingThanFits,
  readSendingDoneFraction,
  UNKNOWN_MP3_LIBRARY_STATUS,
  type Mp3LibraryAlbum,
  type Mp3LibraryStatus,
  type OrganizingProgress,
  type SendingProgress,
} from "@shared/mp3-library/mp3-library";
import {
  mp3LibraryOrganizingSettingsSection,
  mp3LibrarySendingSettingsSection,
} from "@shared/mp3-library/mp3-library-settings";
import { Listeners } from "../events/listeners";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import { areFoldersApart } from "../files/folder-relations";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { SettingsStore } from "../settings/settings-store";
import { TimedProgress } from "../timing/timed-progress";
import {
  readChosenMp3LibraryFolder,
  saveChosenMp3LibraryFolder,
} from "./chosen-mp3-library-folder";
import { readDriveSpace } from "./drive-space";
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
import { sendFilesToMp3Library } from "./mp3-library-sending";
import { SentFilesRecord } from "./sent-files-record";
import { SoundTagReader } from "./sound-tag-reader";
import { listWaitingFiles, summarizeWaitingFiles, type WaitingFile } from "./waiting-files";

/** How often the MP3 library is looked for and its status read again. */
const REFRESH_INTERVAL_MILLISECONDS = 4000;

/** What is said when the waiting files aren't sent by themselves because they don't all fit. */
const TOO_MUCH_TO_SEND_REASON =
  "Not sent by itself: the waiting files take more than the MP3 library's free space.";

const NOT_CONNECTED_REASON = "The MP3 library isn't connected.";

const DISCONNECTED_WHILE_DELETING_REASON =
  "The MP3 library was disconnected while files were being deleted from it.";

const SENDING_UNDER_WAY_REASON =
  "Files are being sent to the MP3 library: organize them once that's done.";

const ORGANIZING_UNDER_WAY_REASON =
  "The MP3 library's files are being organized: try again once that's done.";

/**
 * What is said when the MP3 library's folder and the waiting folder are the same one or lie in each other:
 * sending would then copy files onto themselves.
 */
const FOLDERS_NOT_APART_REASON =
  "The MP3 library's folder and the folder downloads wait in must be two separate folders.";

/** What the MP3 library needs from the rest of the app. */
interface Mp3LibraryDependencies {
  settingsStore: SettingsStore;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
  /** Gives ffmpeg, which changes files' tags when they are organized. */
  helperPrograms: HelperProgramProvider;
}

/**
 * The MP3 library: the folder the MP3 files are sent to (on an MP3 player, a memory card, or the
 * computer). Finds it at whatever drive letter by the marker file in its chosen folder, keeps its status
 * for the pages (connected, room, files waiting, sending, organizing), sends the waiting files to it, and
 * lists, organizes, and deletes what is in it.
 */
export class Mp3Library {
  private status: Mp3LibraryStatus = UNKNOWN_MP3_LIBRARY_STATUS;
  private readonly statusListeners = new Listeners<Mp3LibraryStatus>();
  private readonly finder = new Mp3LibraryFinder();
  private readonly sentFiles: SentFilesRecord;
  private readonly tagReader = new SoundTagReader();
  /** The reading of the status that runs now, if one does. */
  private runningRefresh: Promise<void> | null = null;
  private isSending = false;
  /** True when files began to wait while a sending or an organizing ran: they are sent after it. */
  private isSendingWantedAgain = false;
  private isOrganizing = false;

  constructor(private readonly dependencies: Mp3LibraryDependencies) {
    this.sentFiles = new SentFilesRecord(dependencies.settingsStore);
    // What Organize would change shows in the MP3 library's list, which is read again when the rules change
    dependencies.settingsStore.onSectionSaved(mp3LibraryOrganizingSettingsSection.name, () =>
      this.changeStatus({ contentRevision: this.status.contentRevision + 1 }),
    );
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
   * Tells the MP3 library that the waiting folder got a new file (a download finished): the status is read
   * again, and the waiting files are sent by themselves where that is wanted.
   */
  noteWaitingFilesChanged(): void {
    void this.refreshAfterChange().then(() => this.sendByItselfIfWanted());
  }

  /**
   * Makes a folder the MP3 library's: marks it with the marker file and remembers it. Fails with a plain
   * reason when the folder can't be the MP3 library's.
   */
  async chooseFolder(folderPath: string): Promise<void> {
    const drivePath = splitDrivePath(folderPath);
    if (drivePath === null) {
      throw new PlainFailure("The MP3 library's folder must be on a drive with a letter.");
    }
    if (!areFoldersApart(folderPath, this.dependencies.getWaitingFolderPath())) {
      throw new PlainFailure(FOLDERS_NOT_APART_REASON);
    }
    const markerId = await markMp3LibraryFolder(folderPath).catch((error: unknown) => {
      throw new PlainFailure(
        "The app can't write into this folder, so it can't be the MP3 library's.",
        {
          cause: error,
        },
      );
    });
    const { driveLetter, pathBelowDrive } = drivePath;
    saveChosenMp3LibraryFolder(this.dependencies.settingsStore, { markerId, pathBelowDrive });
    this.changeStatus({
      chosenPathBelowDrive: pathBelowDrive,
      folderPath: joinDrivePath(driveLetter, pathBelowDrive),
      sendingFailureReason: null,
      contentRevision: this.status.contentRevision + 1,
    });
    await this.refreshAfterChange();
    this.sendByItselfIfWanted();
  }

  /**
   * Sends the waiting files to the MP3 library, in order, until all are sent or one can't be. How it goes and
   * how it ended show in the status; a call while a sending or an organizing runs does nothing.
   */
  async sendWaitingFiles(): Promise<void> {
    if (this.isSending || this.isOrganizing) {
      return;
    }
    this.isSending = true;
    let failureReason: string | null;
    try {
      failureReason = await this.runSending();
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
      this.sendByItselfIfWanted();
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
    // The room this made may be what the waiting files were held back for
    this.sendByItselfIfWanted();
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
    // Files that began to wait meanwhile are sent now, where that is wanted
    this.isSendingWantedAgain = false;
    this.sendByItselfIfWanted();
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

  /** Does one sending and returns why it didn't send everything, in plain words, or null when it did. */
  private async runSending(): Promise<string | null> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      return NOT_CONNECTED_REASON;
    }
    if (!areFoldersApart(folderPath, this.dependencies.getWaitingFolderPath())) {
      return FOLDERS_NOT_APART_REASON;
    }
    const files = await this.listFilesToSend();
    const { isComputerCopyRemoved } = this.dependencies.settingsStore.loadSection(
      mp3LibrarySendingSettingsSection,
    );
    const timedProgress = new TimedProgress<Omit<SendingProgress, "times">>(
      readSendingDoneFraction,
      (sending) => this.changeStatus({ sending, sendingFailureReason: null }),
    );
    try {
      await sendFilesToMp3Library(files, folderPath, {
        isComputerCopyRemoved,
        onProgress: (sending) => timedProgress.note(sending),
        onFileSent: (file, isComputerCopyLeft) => {
          if (isComputerCopyLeft) {
            this.sentFiles.noteSent(file);
          }
        },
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

  /**
   * Sends the waiting files without being asked, when the setting says so, the MP3 library is connected, and
   * they all fit; when they don't fit, says so instead of sending a part.
   */
  private sendByItselfIfWanted(): void {
    const { isSentAutomatically } = this.dependencies.settingsStore.loadSection(
      mp3LibrarySendingSettingsSection,
    );
    const { folderPath, waitingFiles } = this.status;
    if (!isSentAutomatically || folderPath === null || waitingFiles.count === 0) {
      return;
    }
    if (this.isSending || this.isOrganizing) {
      this.isSendingWantedAgain = true;
    } else if (isMoreWaitingThanFits(this.status)) {
      this.changeStatus({ sendingFailureReason: TOO_MUCH_TO_SEND_REASON });
    } else {
      void this.sendWaitingFiles();
    }
  }

  /** The files in the waiting folder that weren't sent yet. */
  private async listFilesToSend(): Promise<WaitingFile[]> {
    const waitingFiles = await listWaitingFiles(this.dependencies.getWaitingFolderPath());
    return this.sentFiles.leaveOutSent(waitingFiles);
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
    const waitingFiles = summarizeWaitingFiles(await this.listFilesToSend());
    const isJustConnected = folderPath !== null && !wasConnected;
    this.changeStatus({
      isKnown: true,
      chosenPathBelowDrive: chosenFolder?.pathBelowDrive ?? null,
      folderPath,
      freeBytes: space?.freeBytes ?? null,
      totalBytes: space?.totalBytes ?? null,
      waitingFiles,
      contentRevision: this.status.contentRevision + (isJustConnected ? 1 : 0),
      // What an earlier sending ended with says nothing about the MP3 library connected now
      ...(isJustConnected ? { sendingFailureReason: null } : {}),
    });
    this.dropOutdatedTooMuchReason();
    if (isJustConnected) {
      this.sendByItselfIfWanted();
    }
  }

  /** Takes back the note that the waiting files don't fit, once they do (or none wait any more). */
  private dropOutdatedTooMuchReason(): void {
    const isNoteShown = this.status.sendingFailureReason === TOO_MUCH_TO_SEND_REASON;
    if (isNoteShown && !isMoreWaitingThanFits(this.status)) {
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
