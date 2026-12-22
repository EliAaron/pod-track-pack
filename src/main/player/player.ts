import {
  isMoreWaitingThanFits,
  UNKNOWN_PLAYER_STATUS,
  type PlayerAlbum,
  type PlayerStatus,
} from "@shared/player/player";
import {
  playerOrganizingSettingsSection,
  playerSendingSettingsSection,
} from "@shared/player/player-settings";
import { Listeners } from "../events/listeners";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { SettingsStore } from "../settings/settings-store";
import { readChosenPlayerFolder, saveChosenPlayerFolder } from "./chosen-player-folder";
import { readDriveSpace } from "./drive-space";
import { changeMp3Tags } from "./mp3-tag-changer";
import {
  deletePlayerFiles,
  listPlayerAlbums,
  listPlayerFiles,
  type PlayerFileReading,
} from "./player-files";
import { PlayerFinder } from "./player-finder";
import { markPlayerFolder } from "./player-marker";
import { organizePlayerFiles } from "./player-organizing";
import { areFoldersApart, joinDrivePath, splitDrivePath } from "./player-paths";
import { sendFilesToPlayer } from "./player-sending";
import { SentFilesRecord } from "./sent-files-record";
import { SoundTagReader } from "./sound-tag-reader";
import { listWaitingFiles, summarizeWaitingFiles, type WaitingFile } from "./waiting-files";

/** How often the player is looked for and its status read again. */
const REFRESH_INTERVAL_MILLISECONDS = 4000;

/** What is said when the waiting files aren't sent by themselves because they don't all fit. */
const TOO_MUCH_TO_SEND_REASON =
  "Not sent by itself: the waiting files take more than the player's free space.";

const NOT_PLUGGED_IN_REASON = "The player isn't plugged in.";

const UNPLUGGED_WHILE_DELETING_REASON =
  "The player was unplugged while files were being deleted from it.";

const SENDING_UNDER_WAY_REASON =
  "Files are being sent to the player: organize them once that's done.";

const ORGANIZING_UNDER_WAY_REASON =
  "The player's files are being organized: try again once that's done.";

/**
 * What is said when the player's folder and the waiting folder are the same one or lie in each other:
 * sending would then copy files onto themselves.
 */
const FOLDERS_NOT_APART_REASON =
  "The player's folder and the folder downloads wait in must be two separate folders.";

/** What the player needs from the rest of the app. */
interface PlayerDependencies {
  settingsStore: SettingsStore;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
  /** Gives ffmpeg, which changes files' tags when they are organized. */
  helperPrograms: HelperProgramProvider;
}

/**
 * The MP3 player: finds it at whatever drive letter by the marker file in its chosen folder, keeps its
 * status for the pages (plugged in, room, files waiting, sending, organizing), sends the waiting files to
 * it, and lists, organizes, and deletes what is on it.
 */
export class Player {
  private status: PlayerStatus = UNKNOWN_PLAYER_STATUS;
  private readonly statusListeners = new Listeners<PlayerStatus>();
  private readonly finder = new PlayerFinder();
  private readonly sentFiles: SentFilesRecord;
  private readonly tagReader = new SoundTagReader();
  /** The reading of the status that runs now, if one does. */
  private runningRefresh: Promise<void> | null = null;
  private isSending = false;
  /** True when files began to wait while a sending or an organizing ran: they are sent after it. */
  private isSendingWantedAgain = false;
  private isOrganizing = false;

  constructor(private readonly dependencies: PlayerDependencies) {
    this.sentFiles = new SentFilesRecord(dependencies.settingsStore);
    // What Organize would change shows in the player's list, which is read again when the rules change
    dependencies.settingsStore.onSectionSaved(playerOrganizingSettingsSection.name, () =>
      this.changeStatus({ contentRevision: this.status.contentRevision + 1 }),
    );
  }

  /** Starts looking for the player, now and every few seconds while the app runs. */
  start(): void {
    void this.refresh();
    setInterval(() => void this.refresh(), REFRESH_INTERVAL_MILLISECONDS);
  }

  /** Returns the player's status as last read. */
  getStatus(): PlayerStatus {
    return this.status;
  }

  /** Calls the listener with the status whenever it changes. */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  /**
   * Tells the player that the waiting folder got a new file (a download finished): the status is read
   * again, and the waiting files are sent by themselves where that is wanted.
   */
  noteWaitingFilesChanged(): void {
    void this.refreshAfterChange().then(() => this.sendByItselfIfWanted());
  }

  /**
   * Makes a folder the player's: marks it with the marker file and remembers it. Fails with a plain
   * reason when the folder can't be the player's.
   */
  async chooseFolder(folderPath: string): Promise<void> {
    const drivePath = splitDrivePath(folderPath);
    if (drivePath === null) {
      throw new PlainFailure("The player's folder must be on a drive with a letter.");
    }
    if (!areFoldersApart(folderPath, this.dependencies.getWaitingFolderPath())) {
      throw new PlainFailure(FOLDERS_NOT_APART_REASON);
    }
    const markerId = await markPlayerFolder(folderPath).catch((error: unknown) => {
      throw new PlainFailure("The app can't write into this folder, so it can't be the player's.", {
        cause: error,
      });
    });
    const { driveLetter, pathBelowDrive } = drivePath;
    saveChosenPlayerFolder(this.dependencies.settingsStore, { markerId, pathBelowDrive });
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
   * Sends the waiting files to the player, in order, until all are sent or one can't be. How it goes and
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

  /** Returns what is in the player's folder, by album; nothing while the player isn't plugged in. */
  async listAlbums(): Promise<PlayerAlbum[]> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      return [];
    }
    try {
      return await listPlayerAlbums(folderPath, this.createFileReading());
    } catch (error) {
      // Usually the player unplugged just now, which the next reading of the status shows
      console.warn("The player's folder could not be listed.", error);
      return [];
    }
  }

  /**
   * Deletes files from the player, named by their paths below its folder. Fails with a plain reason when
   * some couldn't be deleted, or the player was unplugged meanwhile.
   */
  async deleteFiles(relativePaths: readonly string[]): Promise<void> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      throw new PlainFailure(NOT_PLUGGED_IN_REASON);
    }
    if (this.isOrganizing) {
      throw new PlainFailure(ORGANIZING_UNDER_WAY_REASON);
    }
    const notDeletedCount = await deletePlayerFiles(folderPath, relativePaths);
    this.changeStatus({ contentRevision: this.status.contentRevision + 1 });
    await this.refreshAfterChange();
    if (this.status.folderPath === null) {
      // The files of a player that is gone look deleted, but they are still on it
      throw new PlainFailure(UNPLUGGED_WHILE_DELETING_REASON);
    }
    // The room this made may be what the waiting files were held back for
    this.sendByItselfIfWanted();
    if (notDeletedCount > 0) {
      throw new PlainFailure(
        notDeletedCount === 1
          ? "1 file couldn't be deleted from the player."
          : `${notDeletedCount} files couldn't be deleted from the player.`,
      );
    }
  }

  /**
   * Makes the planned changes of the player's files (see `PlayerFile.plannedChanges`), so its folders and
   * file names match the files' tags as the organizing settings say. How far it is shows in the status; a
   * call while an organizing runs does nothing. Fails with a plain reason when some files couldn't be
   * changed, the player isn't plugged in, or files are being sent to it.
   */
  async organizeFiles(): Promise<void> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      throw new PlainFailure(NOT_PLUGGED_IN_REASON);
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
    const files = await listPlayerFiles(folderPath, this.createFileReading());
    return organizePlayerFiles(files, {
      playerFolderPath: folderPath,
      changeTags: async (filePath, changes, onWrittenBytes) => {
        const ffmpegPath = await this.dependencies.helperPrograms.getProgramPath("ffmpeg");
        await changeMp3Tags(ffmpegPath, filePath, { changes, onWrittenBytes });
      },
      onProgress: (organizing) => this.changeStatus({ organizing }),
    });
  }

  /** How the player's files are read now: with the tag reader, and the organizing settings as they are. */
  private createFileReading(): PlayerFileReading {
    return {
      tagReader: this.tagReader,
      organizingSettings: this.dependencies.settingsStore.loadSection(
        playerOrganizingSettingsSection,
      ),
    };
  }

  /** Does one sending and returns why it didn't send everything, in plain words, or null when it did. */
  private async runSending(): Promise<string | null> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      return NOT_PLUGGED_IN_REASON;
    }
    if (!areFoldersApart(folderPath, this.dependencies.getWaitingFolderPath())) {
      return FOLDERS_NOT_APART_REASON;
    }
    const files = await this.listFilesToSend();
    const { isComputerCopyRemoved } = this.dependencies.settingsStore.loadSection(
      playerSendingSettingsSection,
    );
    try {
      await sendFilesToPlayer(files, folderPath, {
        isComputerCopyRemoved,
        onProgress: (sending) => this.changeStatus({ sending, sendingFailureReason: null }),
        onFileSent: (file, isComputerCopyLeft) => {
          if (isComputerCopyLeft) {
            this.sentFiles.noteSent(file);
          }
        },
      });
      return null;
    } catch (error) {
      if (!(error instanceof PlainFailure)) {
        console.error("Sending to the player failed.", error);
      }
      return describeFailure(error);
    }
  }

  /**
   * Sends the waiting files without being asked, when the setting says so, the player is plugged in, and
   * they all fit; when they don't fit, says so instead of sending a part.
   */
  private sendByItselfIfWanted(): void {
    const { isSentAutomatically } = this.dependencies.settingsStore.loadSection(
      playerSendingSettingsSection,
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
      .catch((error: unknown) => console.error("The player's status could not be read.", error))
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

  /** Looks for the player, and reads its room and the files that wait. */
  private async readStatus(): Promise<void> {
    const chosenFolder = readChosenPlayerFolder(this.dependencies.settingsStore);
    const wasPluggedIn = this.status.folderPath !== null;
    const folderPath = chosenFolder
      ? await this.finder.find(chosenFolder, this.status.folderPath)
      : null;
    const space = folderPath === null ? null : await readDriveSpace(folderPath);
    const waitingFiles = summarizeWaitingFiles(await this.listFilesToSend());
    const isJustPluggedIn = folderPath !== null && !wasPluggedIn;
    this.changeStatus({
      isKnown: true,
      chosenPathBelowDrive: chosenFolder?.pathBelowDrive ?? null,
      folderPath,
      freeBytes: space?.freeBytes ?? null,
      totalBytes: space?.totalBytes ?? null,
      waitingFiles,
      contentRevision: this.status.contentRevision + (isJustPluggedIn ? 1 : 0),
      // What an earlier sending ended with says nothing about the player plugged in now
      ...(isJustPluggedIn ? { sendingFailureReason: null } : {}),
    });
    this.dropOutdatedTooMuchReason();
    if (isJustPluggedIn) {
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
  private changeStatus(changes: Partial<PlayerStatus>): void {
    const changedStatus = { ...this.status, ...changes };
    if (JSON.stringify(changedStatus) === JSON.stringify(this.status)) {
      return;
    }
    this.status = changedStatus;
    this.statusListeners.notify(changedStatus);
  }
}
