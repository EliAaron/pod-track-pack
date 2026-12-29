import {
  readCopyingDoneFraction,
  type Mp3LibraryFile,
  type Mp3LibraryStatus,
} from "@shared/mp3-library/mp3-library";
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
import { isolateLeftToRight } from "@shared/text/text-direction";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import { openLocalFile } from "../files/opened-file";
import type { FilesToSend, FileToSend } from "../files-to-send/files-to-send";
import { TimedProgress } from "../timing/timed-progress";
import { writeFileCount } from "./file-count";
import type { KeptMp3LibraryRecord } from "./kept-mp3-libraries";
import type { Mp3LibraryContent } from "./mp3-library-content";
import {
  CopyingStopped,
  describeCopyingStart,
  type CopyingReport,
  type FileToCopy,
} from "./mp3-library-copying";
import type { Mp3LibraryState } from "./mp3-library-state";
import type { SeenFiles } from "./seen-files";

/** What is said when the marked files aren't sent by themselves because they don't all fit. */
const TOO_MUCH_TO_SEND_REASON = "Not sent automatically: not enough free space.";

/** What is added to why a sending stopped, while files that are sent by themselves wait for the user. */
const HELD_SENDING_NOTE = "Send automatically is paused until Send or a reconnect.";

/** A waiting file that is being sent. */
type SentFile = FileToSend & FileToCopy;

/** What the files that wait for an MP3 library are sent with. */
interface Mp3LibrarySenderDependencies {
  state: Mp3LibraryState;
  /** What is in the library, where the files are copied to. */
  content: Mp3LibraryContent;
  /** Where the marks are kept. */
  keptLibrary: KeptMp3LibraryRecord;
  filesToSend: FilesToSend;
  seenFiles: SeenFiles;
  /** Reads the waiting files and every library's status afresh, after a change of this one. */
  refreshAll: () => Promise<void>;
}

/**
 * Sends the files that wait for an MP3 library: the ones the user names, and by themselves the ones marked
 * "Send when ready". Keeps these marks, and what the status shows of the files to send.
 */
export class Mp3LibrarySender {
  /** True when files were to be sent while the library was busy: they are sent after it. */
  private isSendingWantedAgain = false;
  /**
   * True from when the user stopped a sending until they ask for one again, or the library is connected
   * anew: nothing is sent by itself meanwhile.
   */
  private isAutomaticSendingHeld = false;

  constructor(private readonly dependencies: Mp3LibrarySenderDependencies) {}

  /**
   * Sends waiting files to the library now, named by their paths below the waiting folder (all of them
   * when null), in order, until all are sent or one can't be. Nothing is sent while the library isn't
   * connected, or is busy. How it goes and how it ended show in the status.
   */
  async sendFiles(relativePaths: readonly string[] | null): Promise<void> {
    if (this.isAutomaticSendingHeld) {
      this.isAutomaticSendingHeld = false;
      // What was held back is sent after the files that are asked for now
      this.isSendingWantedAgain = true;
    }
    const sentPaths = relativePaths ?? this.listWaitingFilePaths();
    if (this.dependencies.state.isConnected && sentPaths.length > 0) {
      await this.sendWaitingFiles(sentPaths, () => true);
    }
  }

  /**
   * Takes in that the library was connected anew: what was held back since the user stopped a sending is
   * sent by itself again.
   */
  noteConnectedAnew(): void {
    this.isAutomaticSendingHeld = false;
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
      this.isAutomaticSendingHeld = false;
      this.sendMarkedFilesIfReady();
    }
  }

  /** Switches the library's `Send automatically`: marks every file to send to it, or none. */
  setSentAutomatically(isSentAutomatically: boolean): void {
    this.changeMarks(() => createSendWhenReadyMarks(isSentAutomatically));
    this.isAutomaticSendingHeld = false;
    this.sendMarkedFilesIfReady();
  }

  /**
   * Takes files off the To send list without sending them, named by their paths below the waiting folder.
   * One that no other library waits for goes to the Recycle Bin. Fails with a plain reason when some
   * couldn't be moved there.
   */
  async deleteWaitingFiles(relativePaths: readonly string[]): Promise<void> {
    const { state, filesToSend, seenFiles, refreshAll } = this.dependencies;
    state.requireNotBusyWith("sending");
    const { declinedFiles, notDeletedCount } = await filesToSend.decline(this.id, relativePaths);
    seenFiles.noteDeclined(this.id, declinedFiles);
    // What is known of the files that aren't in the library has changed
    state.changeStatus({ contentRevision: state.nextContentRevision });
    await refreshAll();
    if (notDeletedCount > 0) {
      throw new PlainFailure(
        `${writeFileCount(notDeletedCount)} couldn't be deleted from the computer.`,
      );
    }
  }

  /**
   * Takes in that files go to other libraries than before: shows the ones that wait for this one now, and
   * sends the marked ones when some came to it.
   */
  noteDestinationsChanged(): void {
    const pathsBefore = new Set(this.listWaitingFilePaths());
    this.dependencies.state.changeStatus(this.takeInFilesToSend());
    this.dropOutdatedTooMuchReason();
    if (this.listWaitingFilePaths().some((relativePath) => !pathsBefore.has(relativePath))) {
      this.sendMarkedFilesIfReady();
    }
  }

  /** Sends what waits to be sent by itself, once the library isn't busy with other work any more. */
  goOnAfterOtherWork(): void {
    // What was to be sent meanwhile is sent now
    this.isSendingWantedAgain = false;
    this.sendMarkedFilesIfReady();
  }

  /**
   * Sends the waiting files that are marked "Send when ready", without being asked, while the library is
   * connected and they all fit; when they don't fit, says so instead of sending a part. Nothing is sent
   * after the user stopped a sending, until they ask for one again or the library is connected anew.
   */
  sendMarkedFilesIfReady(): void {
    const { state } = this.dependencies;
    const markedFiles = this.listMarkedWaitingFiles();
    if (!state.isConnected || markedFiles.length === 0 || this.isAutomaticSendingHeld) {
      return;
    }
    if (state.work !== null) {
      this.isSendingWantedAgain = true;
    } else if (this.isMoreMarkedThanFits()) {
      state.changeStatus({ sendingFailureReason: TOO_MUCH_TO_SEND_REASON });
    } else {
      // A file whose mark is taken back before its turn is left out
      void this.sendWaitingFiles(
        markedFiles.map((file) => file.relativePath),
        (relativePath) => isWaitingFileSentWhenReady(this.status.sendWhenReady, relativePath),
      );
    }
  }

  /**
   * Returns what the status shows of the files to send, as they are now: the waiting files, the downloads
   * whose files have taken their places among them, each file marked as its download was, and the marks
   * without what they kept of files that aren't to be sent to the library any more.
   */
  takeInFilesToSend(): Pick<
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

  /** Takes back the note that the marked files don't fit, once they do (or none is marked any more). */
  dropOutdatedTooMuchReason(): void {
    const isNoteShown = this.status.sendingFailureReason === TOO_MUCH_TO_SEND_REASON;
    if (isNoteShown && !this.isMoreMarkedThanFits()) {
      this.dependencies.state.changeStatus({ sendingFailureReason: null });
    }
  }

  private get status(): Mp3LibraryStatus {
    return this.dependencies.state.status;
  }

  private get id(): string {
    return this.status.id;
  }

  /**
   * Sends waiting files to the library, named by their paths below the waiting folder, in order, until all
   * are sent or one can't be; one that isn't wanted any more when its turn comes is left out. A call while
   * the library is busy does nothing.
   */
  private async sendWaitingFiles(
    relativePaths: readonly string[],
    isStillWanted: (relativePath: string) => boolean,
  ): Promise<void> {
    const { state, refreshAll } = this.dependencies;
    if (state.work !== null) {
      return;
    }
    const stopSignal = state.startWork("sending");
    let failureReason: string | null;
    try {
      failureReason = await this.runSending(relativePaths, { isStillWanted, stopSignal });
    } finally {
      state.endWork();
    }
    state.changeStatus({
      sending: null,
      sendingFailureReason: failureReason,
      contentRevision: state.nextContentRevision,
    });
    await refreshAll();
    const isSentAgain = this.isSendingWantedAgain && failureReason === null;
    this.isSendingWantedAgain = false;
    if (isSentAgain) {
      this.sendMarkedFilesIfReady();
    }
  }

  /** Sends the named waiting files; returns why not everything was sent, in plain words, or null when it was. */
  private async runSending(
    relativePaths: readonly string[],
    { isStillWanted, stopSignal }: SendingWatch,
  ): Promise<string | null> {
    const { state, content, filesToSend } = this.dependencies;
    const files = filesToSend
      .listFor(this.id, relativePaths)
      // In the library a file gets the path it has in the waiting folder
      .map((file): SentFile => ({
        ...file,
        sourceLibraryId: null,
        sourceRelativePath: file.relativePath,
        tags: file.description,
        open: () => openLocalFile(file.path),
      }));
    const timedProgress = new TimedProgress<CopyingReport>(
      readCopyingDoneFraction,
      ({ freeBytes, ...sending }) =>
        state.changeStatus({
          sending,
          sendingFailureReason: null,
          freeBytes: state.isConnected ? freeBytes : null,
        }),
    );
    try {
      // Shown before the library is asked to get ready: a break in the connection can make that take long
      timedProgress.note(describeCopyingStart(files, this.status.freeBytes));
      await content.copyFilesIn(files, {
        isStillWanted: (file) =>
          filesToSend.isWaitingFor(this.id, file) && isStillWanted(file.relativePath),
        stopSignal,
        onFileStarted: (file) => filesToSend.noteCopying(this.id, file),
        onProgress: (sending) => timedProgress.note(sending),
        onFileCopied: (file) => this.noteFileSent(file),
      });
      return null;
    } catch (error) {
      return isStoppedByUser(error) ? this.holdAfterStop(error) : describeFailedSending(error);
    } finally {
      timedProgress.stop();
      filesToSend.noteCopying(this.id, null);
    }
  }

  /**
   * Holds back what is sent by itself, as the user stopped a sending; returns what the pages say of it: how
   * many files weren't sent, and that the ones that are sent by themselves wait.
   */
  private holdAfterStop({ notCopiedCount }: CopyingStopped): string {
    this.isAutomaticSendingHeld = true;
    const stopped = `Stopped: ${writeFileCount(notCopiedCount)} not sent.`;
    return this.listMarkedWaitingFiles().length > 0 ? `${stopped} ${HELD_SENDING_NOTE}` : stopped;
  }

  /**
   * Shows a file that was just sent in the library, as a new one, instead of among the waiting ones, and
   * lets its copy on the computer go once no library waits for it.
   */
  private async noteFileSent(file: SentFile): Promise<void> {
    const { filesToSend, content } = this.dependencies;
    filesToSend.noteSent(this.id, file);
    content.noteFileArrived(file, {
      waitingFiles: filesToSend.describeFor(this.id),
      // Nothing is kept of its mark: a later file of its name starts anew
      sendWhenReady: this.keepMarks((marks) =>
        markFiles(
          marks,
          { relativePaths: [file.relativePath], downloadIds: [] },
          marks.isMarkedByDefault,
        ),
      ),
    });
    await filesToSend.releaseUnneededFiles();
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
    this.dependencies.state.changeStatus({ sendWhenReady: this.keepMarks(changeMarks) });
    this.dropOutdatedTooMuchReason();
  }

  /** Changes the marks and keeps them for the next runs; returns them as they are then. */
  private keepMarks(
    changeMarks: (marks: SendWhenReadyMarks) => SendWhenReadyMarks,
  ): SendWhenReadyMarks {
    const { keptLibrary } = this.dependencies;
    const { sendWhenReady } = keptLibrary.read();
    const changedMarks = changeMarks(sendWhenReady);
    if (JSON.stringify(changedMarks) !== JSON.stringify(sendWhenReady)) {
      keptLibrary.change({ sendWhenReady: changedMarks });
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
}

/** What a sending watches while it runs. */
interface SendingWatch {
  /** Asked before each file is sent, by its path: false leaves the file out. */
  isStillWanted: (relativePath: string) => boolean;
  /** Fires when the user stops the sending. */
  stopSignal: AbortSignal;
}

/** Returns true for the failure of a copying that the user stopped. */
function isStoppedByUser(error: unknown): error is CopyingStopped {
  return error instanceof CopyingStopped && error.obstacle === "stoppedByUser";
}

/** Says in plain words why a sending stopped, and how many files were not sent. */
function describeFailedSending(error: unknown): string {
  if (!(error instanceof CopyingStopped)) {
    if (!(error instanceof PlainFailure)) {
      console.error("Sending to the MP3 library failed.", error);
    }
    return describeFailure(error);
  }
  const notSent = `${writeFileCount(error.notCopiedCount)} not sent`;
  switch (error.obstacle) {
    case "stoppedByUser":
      return `Stopped: ${notSent}.`;
    case "noRoom":
      return `Not enough free space: ${notSent}.`;
    case "targetDisconnected":
      return `Disconnected: ${notSent}.`;
    case "sourceDisconnected":
    case "fileFailed":
      return `"${isolateLeftToRight(error.fileName)}" couldn't be copied (${error.detail}): ${notSent}.`;
  }
}
