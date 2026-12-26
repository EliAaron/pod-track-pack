import {
  UNKNOWN_MP3_LIBRARY_STATUS,
  type Mp3LibraryStatus,
  type RememberedDriveSpace,
  type TransferProgress,
} from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import type { FilesToSend } from "../files-to-send/files-to-send";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { SoundTagReader } from "../sound-files/sound-tag-reader";
import { readDriveSpace, type DriveSpace } from "./drive-space";
import type { KeptMp3LibraryRecord } from "./kept-mp3-libraries";
import { Mp3LibraryContent } from "./mp3-library-content";
import { Mp3LibraryFinder } from "./mp3-library-finder";
import type { TakenMp3LibraryFolder } from "./mp3-library-folder-choice";
import { Mp3LibrarySender } from "./mp3-library-sender";
import { Mp3LibraryState } from "./mp3-library-state";
import { RememberedDriveSpaceRecord } from "./remembered-drive-space";
import type { SeenFiles } from "./seen-files";
import { removeUnfinishedFiles } from "./unfinished-files";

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

/**
 * One MP3 library: a folder the MP3 files are sent to (on an MP3 player, a memory card, or the computer).
 * Finds it at whatever drive letter by the marker file in its chosen folder, and keeps its status for the
 * pages: its name, whether it is connected, its room, and the work its parts do.
 */
export class Mp3Library {
  /** What is in its folder. */
  readonly content: Mp3LibraryContent;
  /** The files that wait for it, and their sending. */
  readonly sender: Mp3LibrarySender;
  private readonly state: Mp3LibraryState;
  private readonly finder = new Mp3LibraryFinder();
  private readonly rememberedSpace: RememberedDriveSpaceRecord;

  constructor(
    private readonly keptLibrary: KeptMp3LibraryRecord,
    private readonly dependencies: Mp3LibraryDependencies,
  ) {
    const { filesToSend, onStatusChanged } = dependencies;
    const { id, name, folder, sendWhenReady } = keptLibrary.read();
    this.rememberedSpace = new RememberedDriveSpaceRecord(keptLibrary);
    this.state = new Mp3LibraryState(
      {
        ...UNKNOWN_MP3_LIBRARY_STATUS,
        id,
        name,
        chosenPathBelowDrive: folder?.pathBelowDrive ?? null,
        sendWhenReady,
        downloadedFiles: [...filesToSend.getDownloadedFiles()],
      },
      onStatusChanged,
    );
    this.content = new Mp3LibraryContent({
      ...dependencies,
      state: this.state,
      getMarkerId: () => this.getMarkerId(),
      onReadyForFiles: () => this.sender.goOnAfterOtherWork(),
    });
    this.sender = new Mp3LibrarySender({
      ...dependencies,
      state: this.state,
      content: this.content,
      keptLibrary,
    });
  }

  get id(): string {
    return this.state.status.id;
  }

  /** Returns the library's status as last read. */
  getStatus(): Mp3LibraryStatus {
    return this.state.status;
  }

  /** Returns the id in the marker file of the library's folder; null while none was chosen. */
  getMarkerId(): string | null {
    return this.keptLibrary.read().folder?.markerId ?? null;
  }

  /** Fails plainly while the library is busy: files are copied into it or from it, or organized in it. */
  requireIdle(): void {
    this.state.requireIdle();
  }

  rename(name: string): void {
    this.keptLibrary.change({ name });
    this.state.changeStatus({ name });
  }

  /** Makes a folder the library's (see `takeMp3LibraryFolder`). */
  async useFolder({ chosenFolder, folderPath }: TakenMp3LibraryFolder): Promise<void> {
    if (chosenFolder.markerId !== this.getMarkerId()) {
      this.rememberedSpace.forget();
      this.dependencies.seenFiles.forgetLibrary(this.id);
    }
    this.keptLibrary.change({ folder: chosenFolder });
    this.state.changeStatus({
      chosenPathBelowDrive: chosenFolder.pathBelowDrive,
      folderPath,
      sendingFailureReason: null,
      transferFailureReason: null,
      // The files that arrived before are another folder's
      arrivedFiles: [],
      contentRevision: this.state.nextContentRevision,
    });
    await this.dependencies.refreshAll();
    this.startWithConnectedFolder();
  }

  /** Looks for the library's folder, and reads its room and which files wait for it. */
  async refresh(): Promise<void> {
    const { state, sender } = this;
    const { folder } = this.keptLibrary.read();
    const folderPath = folder && (await this.finder.find(folder, state.status.folderPath));
    const isJustConnected = folderPath !== null && state.status.folderPath === null;
    if (isJustConnected && state.work === null) {
      // Before the library shows as connected, so no other work begins in it meanwhile
      await removeUnfinishedFiles(folderPath);
    }
    const space = folderPath === null ? null : await readDriveSpace(folderPath);
    const isFileArrived =
      this.dependencies.filesToSend.getDownloadedFiles().length >
      state.status.downloadedFiles.length;
    state.changeStatus({
      isKnown: true,
      folderPath,
      freeBytes: this.pickFreeBytes(space),
      totalBytes: space?.totalBytes ?? null,
      rememberedSpace: this.updateRememberedSpace(space),
      ...sender.takeInFilesToSend(),
      contentRevision: isJustConnected ? state.nextContentRevision : state.status.contentRevision,
      // How an earlier copying ended says nothing about the MP3 library connected now
      ...(isJustConnected ? { sendingFailureReason: null, transferFailureReason: null } : {}),
    });
    sender.dropOutdatedTooMuchReason();
    if (isJustConnected) {
      this.startWithConnectedFolder();
    } else if (isFileArrived) {
      sender.sendMarkedFilesIfReady();
    }
  }

  /** Has the library's list read again: what Organize would do with its files has changed. */
  noteOrganizingRulesChanged(): void {
    this.state.changeStatus({ contentRevision: this.state.nextContentRevision });
  }

  /**
   * Keeps the library for a copying between it and another one, until `endTransfer`: nothing else changes
   * its files meanwhile. Fails plainly while the library isn't connected, or is busy.
   */
  startTransfer(): void {
    this.state.requireFolderPath();
    this.state.startWork("transferring");
    this.state.changeStatus({ transferFailureReason: null });
  }

  /**
   * Shows how far a copying between the library and another one is.
   *
   * @param freeBytes The library's free space as far as the copying into it is (see `CopyingReport`).
   */
  showTransfer(transfer: TransferProgress, freeBytes?: number | null): void {
    const { state } = this;
    const isRoomTold = freeBytes !== undefined && state.status.folderPath !== null;
    state.changeStatus({ transfer, ...(isRoomTold ? { freeBytes } : {}) });
  }

  /** Shows what a copying between the library and another one couldn't do, in plain words (null for none). */
  showTransferFailure(reason: string | null): void {
    this.state.changeStatus({ transferFailureReason: reason });
  }

  /** Lets the library go on after a copying between it and another one, first with what waited meanwhile. */
  async endTransfer(): Promise<void> {
    const { state } = this;
    state.endWork();
    state.changeStatus({ transfer: null, contentRevision: state.nextContentRevision });
    await this.dependencies.refreshAll();
    this.sender.goOnAfterOtherWork();
  }

  /**
   * Does what follows when the library's folder is there anew: notes what was deleted from it meanwhile
   * (also while no page shows it), and sends the marked files.
   */
  private startWithConnectedFolder(): void {
    void this.content.list();
    this.sender.sendMarkedFilesIfReady();
  }

  /**
   * Returns the free space to show: as just read, but while files are copied into the library what the
   * copying tells (see `CopyingReport.freeBytes`). Null while the library isn't connected.
   */
  private pickFreeBytes(space: DriveSpace | null): number | null {
    if (space === null) {
      return null;
    }
    return (this.content.isFilling ? this.state.status.freeBytes : null) ?? space.freeBytes;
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
}
