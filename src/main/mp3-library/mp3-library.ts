import {
  readSendingDoneFraction,
  UNKNOWN_MP3_LIBRARY_STATUS,
  type Mp3LibraryAlbum,
  type Mp3LibraryFile,
  type Mp3LibraryStatus,
  type OrganizingProgress,
  type RememberedDriveSpace,
  type SendingProgress,
} from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import {
  createSendWhenReadyMarks,
  isWaitingFileSentWhenReady,
  keepMarksOf,
  leaveMarkedFiles,
  markFiles,
  moveMarkToFile,
  type FilesToSendSelection,
  type SendWhenReadyMarks,
} from "@shared/mp3-library/send-when-ready";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import { areFoldersApart } from "../files/folder-relations";
import type { FilesToSend, FileToSend } from "../files-to-send/files-to-send";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import { groupFilesByAlbum } from "../sound-files/album-grouping";
import type { SoundTagReader } from "../sound-files/sound-tag-reader";
import { TimedProgress } from "../timing/timed-progress";
import { readDriveSpace, type DriveSpace } from "./drive-space";
import type { KeptMp3LibraryRecord } from "./kept-mp3-libraries";
import { changeMp3Tags } from "./mp3-tag-changer";
import {
  deleteMp3LibraryFiles,
  listMp3LibraryFiles,
  type Mp3LibraryFileReading,
} from "./mp3-library-files";
import { Mp3LibraryFinder } from "./mp3-library-finder";
import {
  WAITING_FOLDER_NOT_APART_REASON,
  type TakenMp3LibraryFolder,
} from "./mp3-library-folder-choice";
import { readMp3LibraryMarkerId } from "./mp3-library-marker";
import { organizeMp3LibraryFiles } from "./mp3-library-organizing";
import { sendFilesToMp3Library, type SendingReport } from "./mp3-library-sending";
import { RememberedDriveSpaceRecord } from "./remembered-drive-space";
import type { SeenFiles } from "./seen-files";

/** What is said when the marked files aren't sent by themselves because they don't all fit. */
const TOO_MUCH_TO_SEND_REASON = "Not sent automatically: not enough free space.";

const NOT_CONNECTED_REASON = "MP3 library not connected.";

const DISCONNECTED_WHILE_DELETING_REASON = "The MP3 library was disconnected during the deletion.";

/** What is said when a request has to wait for the work a library is busy with. */
const BUSY_REASONS = {
  sending: "Sending is in progress. Try again once it is done.",
  organizing: "Organizing is in progress. Try again once it is done.",
} as const;

/** The work an MP3 library can be busy with: one waits for the other. */
type LibraryWork = keyof typeof BUSY_REASONS;

/** What an MP3 library works with; the same for all of them. */
interface Mp3LibraryDependencies {
  filesToSend: FilesToSend;
  seenFiles: SeenFiles;
  tagReader: SoundTagReader;
  /** Gives ffmpeg, which changes files' tags when they are organized. */
  helperPrograms: HelperProgramProvider;
  getOrganizingSettings: () => Mp3LibraryOrganizingSettings;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
  /** Reads the waiting files and every library's status afresh, after a change of this one. */
  refreshAll: () => Promise<void>;
  /** Called whenever the library's status changed. */
  onStatusChanged: () => void;
}

/** A listing of the library's folder that runs now. */
interface RunningListing {
  /** The status's `contentRevision` when it began. */
  contentRevision: number;
  albums: Promise<Mp3LibraryAlbum[]>;
}

/**
 * One MP3 library: a folder the MP3 files are sent to (on an MP3 player, a memory card, or the computer).
 * Finds it at whatever drive letter by the marker file in its chosen folder, keeps its status for the
 * pages (connected, room, files waiting, sending, organizing), sends the files that wait for it (by
 * themselves the ones marked "Send when ready"), and lists, organizes, and deletes what is in it.
 */
export class Mp3Library {
  private status: Mp3LibraryStatus;
  private readonly finder = new Mp3LibraryFinder();
  private readonly rememberedSpace: RememberedDriveSpaceRecord;
  /** What the library is busy with; null while with nothing. */
  private work: LibraryWork | null = null;
  /** True when files were to be sent while a sending or an organizing ran: they are sent after it. */
  private isSendingWantedAgain = false;
  private runningListing: RunningListing | null = null;

  constructor(
    private readonly keptLibrary: KeptMp3LibraryRecord,
    private readonly dependencies: Mp3LibraryDependencies,
  ) {
    const { id, name, folder, sendWhenReady } = keptLibrary.read();
    this.rememberedSpace = new RememberedDriveSpaceRecord(keptLibrary);
    this.status = {
      ...UNKNOWN_MP3_LIBRARY_STATUS,
      id,
      name,
      chosenPathBelowDrive: folder?.pathBelowDrive ?? null,
      sendWhenReady,
      downloadedFiles: [...dependencies.filesToSend.getDownloadedFiles()],
    };
  }

  get id(): string {
    return this.status.id;
  }

  /** Returns the library's status as last read. */
  getStatus(): Mp3LibraryStatus {
    return this.status;
  }

  /** Returns the id in the marker file of the library's folder; null while none was chosen. */
  getMarkerId(): string | null {
    return this.keptLibrary.read().folder?.markerId ?? null;
  }

  /** Fails plainly while the library is busy: files are sent to it, or organized in it. */
  requireIdle(): void {
    if (this.work !== null) {
      throw new PlainFailure(BUSY_REASONS[this.work]);
    }
  }

  rename(name: string): void {
    this.keptLibrary.change({ name });
    this.changeStatus({ name });
  }

  /** Makes a folder the library's (see `takeMp3LibraryFolder`). */
  async useFolder({ chosenFolder, folderPath }: TakenMp3LibraryFolder): Promise<void> {
    if (chosenFolder.markerId !== this.getMarkerId()) {
      this.rememberedSpace.forget();
      this.dependencies.seenFiles.forgetLibrary(this.id);
    }
    this.keptLibrary.change({ folder: chosenFolder });
    this.changeStatus({
      chosenPathBelowDrive: chosenFolder.pathBelowDrive,
      folderPath,
      sendingFailureReason: null,
      // The files sent before are another folder's
      sentFiles: [],
      contentRevision: this.status.contentRevision + 1,
    });
    await this.dependencies.refreshAll();
    this.startWithConnectedFolder();
  }

  /** Looks for the library's folder, and reads its room and which files wait for it. */
  async refresh(): Promise<void> {
    const { folder } = this.keptLibrary.read();
    const folderPath = folder && (await this.finder.find(folder, this.status.folderPath));
    const space = folderPath === null ? null : await readDriveSpace(folderPath);
    const isJustConnected = folderPath !== null && this.status.folderPath === null;
    const isFileArrived =
      this.dependencies.filesToSend.getDownloadedFiles().length >
      this.status.downloadedFiles.length;
    this.changeStatus({
      isKnown: true,
      folderPath,
      freeBytes: this.pickFreeBytes(space),
      totalBytes: space?.totalBytes ?? null,
      rememberedSpace: this.updateRememberedSpace(space),
      ...this.takeInFilesToSend(),
      contentRevision: this.status.contentRevision + (isJustConnected ? 1 : 0),
      // What an earlier sending ended with says nothing about the MP3 library connected now
      ...(isJustConnected ? { sendingFailureReason: null } : {}),
    });
    this.dropOutdatedTooMuchReason();
    if (isJustConnected) {
      this.startWithConnectedFolder();
    } else if (isFileArrived) {
      this.sendMarkedFilesIfReady();
    }
  }

  /**
   * Takes in that files go to other libraries than before: shows the ones that wait for this one now, and
   * sends the marked ones when some came to it.
   */
  noteDestinationsChanged(): void {
    const pathsBefore = new Set(this.listWaitingFilePaths());
    this.changeStatus(this.takeInFilesToSend());
    this.dropOutdatedTooMuchReason();
    if (this.listWaitingFilePaths().some((relativePath) => !pathsBefore.has(relativePath))) {
      this.sendMarkedFilesIfReady();
    }
  }

  /** Has the library's list read again: what Organize would do with its files has changed. */
  noteOrganizingRulesChanged(): void {
    this.changeStatus({ contentRevision: this.status.contentRevision + 1 });
  }

  /**
   * Sends waiting files to the library now, named by their paths below the waiting folder (all of them
   * when null), in order, until all are sent or one can't be. Nothing is sent while the library isn't
   * connected, or while a sending or an organizing runs. How it goes and how it ended show in the status.
   */
  async sendFiles(relativePaths: readonly string[] | null): Promise<void> {
    const sentPaths = relativePaths ?? this.listWaitingFilePaths();
    if (this.status.folderPath !== null && sentPaths.length > 0) {
      await this.sendWaitingFiles(sentPaths, () => true);
    }
  }

  /**
   * Marks files of the To send list "Send when ready", or takes their marks back. A marked file is sent
   * by itself once it is downloaded and the library is connected: at once when both already are. One
   * whose mark is taken back waits until it is sent by hand; one that is being copied is still sent.
   */
  setFilesSentWhenReady(files: FilesToSendSelection, isSentWhenReady: boolean): void {
    const namedFiles = this.resolveFilesToSend(files);
    this.changeMarks((marks) => markFiles(marks, namedFiles, isSentWhenReady));
    if (isSentWhenReady) {
      this.sendMarkedFilesIfReady();
    }
  }

  /** Switches the library's `Send automatically`: marks every file to send to it, or none. */
  setSentAutomatically(isSentAutomatically: boolean): void {
    this.changeMarks(() => createSendWhenReadyMarks(isSentAutomatically));
    this.sendMarkedFilesIfReady();
  }

  /**
   * Takes files off the To send list without sending them, named by their paths below the waiting folder.
   * One that no other library waits for goes to the Recycle Bin. Fails with a plain reason when some
   * couldn't be moved there.
   */
  async deleteWaitingFiles(relativePaths: readonly string[]): Promise<void> {
    if (this.work === "sending") {
      throw new PlainFailure(BUSY_REASONS.sending);
    }
    const { filesToSend, seenFiles, refreshAll } = this.dependencies;
    const { declinedFiles, notDeletedCount } = await filesToSend.decline(this.id, relativePaths);
    seenFiles.noteDeclined(this.id, declinedFiles);
    await refreshAll();
    if (notDeletedCount > 0) {
      throw new PlainFailure(
        notDeletedCount === 1
          ? "1 file couldn't be deleted from the computer."
          : `${notDeletedCount} files couldn't be deleted from the computer.`,
      );
    }
  }

  /**
   * Returns what is in the library's folder, by album; nothing while the library isn't connected. A call
   * that comes while a listing runs gets that one, unless the folder may have changed since it began.
   */
  listAlbums(): Promise<Mp3LibraryAlbum[]> {
    const { contentRevision } = this.status;
    if (this.runningListing?.contentRevision !== contentRevision) {
      const listing: RunningListing = {
        contentRevision,
        albums: this.readAlbums().finally(() => {
          if (this.runningListing === listing) {
            this.runningListing = null;
          }
        }),
      };
      this.runningListing = listing;
    }
    return this.runningListing.albums;
  }

  /**
   * Deletes files from the library, named by their paths below its folder. Fails with a plain reason when
   * some couldn't be deleted, or the library was disconnected meanwhile.
   */
  async deleteFiles(relativePaths: readonly string[]): Promise<void> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      throw new PlainFailure(NOT_CONNECTED_REASON);
    }
    if (this.work === "organizing") {
      throw new PlainFailure(BUSY_REASONS.organizing);
    }
    const notDeletedCount = await deleteMp3LibraryFiles(folderPath, relativePaths);
    this.changeStatus({ contentRevision: this.status.contentRevision + 1 });
    await this.dependencies.refreshAll();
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
   * Makes the planned changes of the library's files (see `Mp3LibraryFile.plannedChanges`), so its folders
   * and file names match the files' tags as the organizing settings say. How far it is shows in the
   * status; a call while an organizing runs does nothing. Fails with a plain reason when some files
   * couldn't be changed, the library isn't connected, or files are being sent to it.
   */
  async organizeFiles(): Promise<void> {
    const { folderPath } = this.status;
    if (folderPath === null) {
      throw new PlainFailure(NOT_CONNECTED_REASON);
    }
    if (this.work === "organizing") {
      return;
    }
    this.requireIdle();
    this.work = "organizing";
    let notChangedCount: number;
    try {
      notChangedCount = await this.runOrganizing(folderPath);
    } finally {
      this.work = null;
      this.changeStatus({ organizing: null, contentRevision: this.status.contentRevision + 1 });
    }
    await this.dependencies.refreshAll();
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

  /**
   * Does what follows when the library's folder is there anew: notes what was deleted from it meanwhile
   * (also while no page shows it), and sends the marked files.
   */
  private startWithConnectedFolder(): void {
    void this.listAlbums();
    this.sendMarkedFilesIfReady();
  }

  /** Does one organizing; returns how many files couldn't be changed. */
  private async runOrganizing(folderPath: string): Promise<number> {
    const { files } = await listMp3LibraryFiles(folderPath, this.createFileReading());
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

  /** Reads what is in the library's folder, and notes what was seen in it. */
  private async readAlbums(): Promise<Mp3LibraryAlbum[]> {
    const { folderPath, contentRevision } = this.status;
    if (folderPath === null) {
      return [];
    }
    try {
      const { files, isWhole } = await listMp3LibraryFiles(folderPath, this.createFileReading());
      const albums = groupFilesByAlbum(files);
      if (isWhole) {
        await this.noteSeenFiles(albums, { folderPath, contentRevision });
      }
      return albums;
    } catch (error) {
      // Usually the MP3 library was disconnected just now, which the next reading of the status shows
      console.warn("The MP3 library's folder could not be listed.", error);
      return [];
    }
  }

  /**
   * Notes the files a listing of the whole folder found as seen in the library. A listing during which the
   * library was disconnected, or the app changed it, may miss files that are there: it notes nothing.
   */
  private async noteSeenFiles(
    albums: readonly Mp3LibraryAlbum[],
    listing: { folderPath: string; contentRevision: number },
  ): Promise<void> {
    const isStillConnected =
      (await readMp3LibraryMarkerId(listing.folderPath)) === this.getMarkerId();
    const isUnchanged =
      listing.contentRevision === this.status.contentRevision && this.work !== "organizing";
    if (isStillConnected && isUnchanged) {
      const { seenFiles, filesToSend } = this.dependencies;
      seenFiles.noteReading(
        this.id,
        albums.flatMap(({ name: albumName, files }) =>
          files.map(({ name }) => ({ albumName, name })),
        ),
        filesToSend.listWaitingFileKeys(),
      );
    }
  }

  /** How the library's files are read now: with the tag reader, and the organizing settings as they are. */
  private createFileReading(): Mp3LibraryFileReading {
    const { tagReader, getOrganizingSettings } = this.dependencies;
    return { tagReader, organizingSettings: getOrganizingSettings() };
  }

  /**
   * Sends waiting files to the library, named by their paths below the waiting folder, in order, until all
   * are sent or one can't be; one that isn't wanted any more when its turn comes is left out. A call while
   * a sending or an organizing runs does nothing.
   */
  private async sendWaitingFiles(
    relativePaths: readonly string[],
    isStillWanted: (relativePath: string) => boolean,
  ): Promise<void> {
    if (this.work !== null) {
      return;
    }
    this.work = "sending";
    this.changeStatus({ sentFiles: [] });
    let failureReason: string | null;
    try {
      failureReason = await this.runSending(relativePaths, isStillWanted);
    } finally {
      this.work = null;
    }
    this.changeStatus({
      sending: null,
      sendingFailureReason: failureReason,
      contentRevision: this.status.contentRevision + 1,
    });
    await this.dependencies.refreshAll();
    const isSentAgain = this.isSendingWantedAgain && failureReason === null;
    this.isSendingWantedAgain = false;
    if (isSentAgain) {
      this.sendMarkedFilesIfReady();
    }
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
    const { filesToSend, getWaitingFolderPath } = this.dependencies;
    if (!areFoldersApart(folderPath, getWaitingFolderPath())) {
      return WAITING_FOLDER_NOT_APART_REASON;
    }
    const timedProgress = new TimedProgress<SendingReport>(
      readSendingDoneFraction,
      ({ freeBytes, ...sending }) => this.showSending(sending, freeBytes),
    );
    try {
      await sendFilesToMp3Library(filesToSend.listFor(this.id, relativePaths), folderPath, {
        isStillWanted: (file) =>
          filesToSend.isWaitingFor(this.id, file) && isStillWanted(file.relativePath),
        onFileStarted: (file) => filesToSend.noteCopying(this.id, file),
        onProgress: (sending) => timedProgress.note(sending),
        onFileSent: (file) => this.noteFileSent(file),
      });
      return null;
    } catch (error) {
      if (!(error instanceof PlainFailure)) {
        console.error("Sending to the MP3 library failed.", error);
      }
      return describeFailure(error);
    } finally {
      timedProgress.stop();
      filesToSend.noteCopying(this.id, null);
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

  /**
   * Shows a file that was just sent in the library, as a new one, instead of among the waiting ones, and
   * lets its copy on the computer go once no library waits for it.
   */
  private async noteFileSent(file: FileToSend): Promise<void> {
    const { filesToSend, seenFiles } = this.dependencies;
    const { relativePath, name, albumName, sizeBytes } = file;
    filesToSend.noteSent(this.id, file);
    seenFiles.noteSent(this.id, file);
    const contentRevision = this.status.contentRevision + 1;
    this.changeStatus({
      waitingFiles: filesToSend.describeFor(this.id),
      // Nothing is kept of its mark: a later file of its name starts anew
      sendWhenReady: this.keepMarks((marks) =>
        markFiles(
          marks,
          { relativePaths: [relativePath], downloadIds: [] },
          marks.isMarkedByDefault,
        ),
      ),
      sentFiles: [
        ...this.status.sentFiles,
        { relativePath, name, albumName, sizeBytes, sentAtRevision: contentRevision },
      ],
      contentRevision,
    });
    await filesToSend.releaseUnneededFiles();
  }

  /**
   * Sends the waiting files that are marked "Send when ready", without being asked, while the library is
   * connected and they all fit; when they don't fit, says so instead of sending a part.
   */
  private sendMarkedFilesIfReady(): void {
    const markedFiles = this.listMarkedWaitingFiles();
    if (this.status.folderPath === null || markedFiles.length === 0) {
      return;
    }
    if (this.work !== null) {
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

  /** Returns the files that wait for the library, as the pages show them. */
  private listWaitingFiles(): Mp3LibraryFile[] {
    return this.status.waitingFiles.albums.flatMap((album) => album.files);
  }

  private listWaitingFilePaths(): string[] {
    return this.listWaitingFiles().map((file) => file.relativePath);
  }

  /** Returns the waiting files that are marked "Send when ready". */
  private listMarkedWaitingFiles(): Mp3LibraryFile[] {
    return leaveMarkedFiles(this.listWaitingFiles(), this.status.sendWhenReady);
  }

  /** True when the marked waiting files take more than the library's free space (as far as it is known). */
  private isMoreMarkedThanFits(): boolean {
    const markedBytes = this.listMarkedWaitingFiles().reduce(
      (sizeBytes, file) => sizeBytes + file.sizeBytes,
      0,
    );
    return this.status.freeBytes !== null && markedBytes > this.status.freeBytes;
  }

  /** Changes the "Send when ready" marks, keeps them, and shows them. */
  private changeMarks(changeMarks: (marks: SendWhenReadyMarks) => SendWhenReadyMarks): void {
    this.changeStatus({ sendWhenReady: this.keepMarks(changeMarks) });
    this.dropOutdatedTooMuchReason();
  }

  /** Changes the marks and keeps them for the next runs; returns them as they are then. */
  private keepMarks(
    changeMarks: (marks: SendWhenReadyMarks) => SendWhenReadyMarks,
  ): SendWhenReadyMarks {
    const { sendWhenReady } = this.keptLibrary.read();
    const changedMarks = changeMarks(sendWhenReady);
    if (JSON.stringify(changedMarks) !== JSON.stringify(sendWhenReady)) {
      this.keptLibrary.change({ sendWhenReady: changedMarks });
    }
    return changedMarks;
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

  /**
   * Returns what the files to send change in the status, as they are now: the waiting files, the downloads
   * whose files have taken their places among them, each file marked as its download was, and the marks
   * without what they kept of files that aren't to be sent to the library any more.
   */
  private takeInFilesToSend(): Pick<
    Mp3LibraryStatus,
    "waitingFiles" | "downloadedFiles" | "sendWhenReady"
  > {
    const { filesToSend } = this.dependencies;
    const waitingFiles = filesToSend.describeFor(this.id);
    const downloadedFiles = [...filesToSend.getDownloadedFiles()];
    const arrivedDownloads = downloadedFiles.slice(this.status.downloadedFiles.length);
    const sendWhenReady = this.keepMarks((marks) => {
      const movedMarks = arrivedDownloads.reduce(moveMarkToFile, marks);
      return keepMarksOf(movedMarks, {
        // No file at all may mean the waiting folder is out of reach for a moment: nothing is forgotten then
        relativePaths: filesToSend.isNoFileThere()
          ? movedMarks.exceptions.relativePaths
          : waitingFiles.albums.flatMap((album) => album.files.map((file) => file.relativePath)),
        downloadIds: filesToSend.listDownloadIdsToCome(this.id),
      });
    });
    return { waitingFiles, downloadedFiles, sendWhenReady };
  }

  /**
   * Returns the free space to show: as just read, but during a sending what the sending tells (see
   * `SendingReport.freeBytes`). Null while the library isn't connected.
   */
  private pickFreeBytes(space: DriveSpace | null): number | null {
    if (space === null) {
      return null;
    }
    return (this.work === "sending" ? this.status.freeBytes : null) ?? space.freeBytes;
  }

  /**
   * Remembers the room of the connected library as just read; returns the room it had when last connected
   * while it isn't (or can't be read), null otherwise.
   */
  private updateRememberedSpace(space: DriveSpace | null): RememberedDriveSpace | null {
    if (space !== null) {
      this.rememberedSpace.note(space);
      return null;
    }
    this.rememberedSpace.keepLatest();
    return this.rememberedSpace.read();
  }

  /** Takes back the note that the marked files don't fit, once they do (or none is marked any more). */
  private dropOutdatedTooMuchReason(): void {
    const isNoteShown = this.status.sendingFailureReason === TOO_MUCH_TO_SEND_REASON;
    if (isNoteShown && !this.isMoreMarkedThanFits()) {
      this.changeStatus({ sendingFailureReason: null });
    }
  }

  /** Changes parts of the status and tells of it, unless nothing is different. */
  private changeStatus(changes: Partial<Mp3LibraryStatus>): void {
    const changedStatus = { ...this.status, ...changes };
    if (JSON.stringify(changedStatus) !== JSON.stringify(this.status)) {
      this.status = changedStatus;
      this.dependencies.onStatusChanged();
    }
  }
}
