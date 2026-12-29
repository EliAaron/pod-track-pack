import {
  UNKNOWN_MP3_LIBRARY_STATUS,
  type AutomaticCopying,
  type Mp3LibraryStatus,
  type RememberedDriveSpace,
  type TransferProgress,
} from "@shared/mp3-library/mp3-library";
import { PlainFailure } from "../failures/plain-failure";
import type { FilesToSend } from "../files-to-send/files-to-send";
import type { KeptMp3LibraryRecord } from "./kept-mp3-libraries";
import type {
  LibraryKind,
  LibraryKindLookup,
  LibraryStorage,
  OtherLibrary,
  PlaceChoice,
  StorageSpace,
  TakenPlace,
} from "./library-kind";
import { Mp3LibraryContent } from "./mp3-library-content";
import { Mp3LibrarySender } from "./mp3-library-sender";
import { Mp3LibraryState } from "./mp3-library-state";
import { RememberedDriveSpaceRecord } from "./remembered-drive-space";
import type { SeenFiles } from "./seen-files";

/** What an MP3 library works with; the same for all of them. */
interface Mp3LibraryDependencies {
  kinds: LibraryKindLookup;
  filesToSend: FilesToSend;
  seenFiles: SeenFiles;
  /** Reads the waiting files and every library's status afresh, after a change of this one. */
  refreshAll: () => Promise<void>;
  /** Called whenever the library's status changed. */
  onStatusChanged: () => void;
}

/**
 * One MP3 library: a place the MP3 files are sent to (e.g. a folder on an MP3 player). Where its files are is
 * its storage's matter, which its kind gives it. Keeps its status for the pages: its name, whether it is
 * connected, its room, and the work its parts do.
 */
export class Mp3Library {
  /** What is in it. */
  readonly content: Mp3LibraryContent;
  /** The files that wait for it, and their sending. */
  readonly sender: Mp3LibrarySender;
  private readonly kind: LibraryKind;
  private readonly state: Mp3LibraryState;
  private readonly rememberedSpace: RememberedDriveSpaceRecord;
  private storage: LibraryStorage;
  /** True until the storage was looked at for the first time. */
  private isStorageNew = true;

  constructor(
    private readonly keptLibrary: KeptMp3LibraryRecord,
    private readonly dependencies: Mp3LibraryDependencies,
  ) {
    const { id, name, kindId, locator, sendWhenReady, automaticCopying } = keptLibrary.read();
    this.kind = dependencies.kinds.get(kindId);
    this.storage = this.openStorage();
    this.rememberedSpace = new RememberedDriveSpaceRecord(keptLibrary);
    this.state = new Mp3LibraryState(
      {
        ...UNKNOWN_MP3_LIBRARY_STATUS,
        id,
        name,
        kindId,
        abilities: this.kind.abilities,
        presence: Object.keys(locator).length > 0 ? "disconnected" : "notChosen",
        sendWhenReady,
        automaticCopying,
        downloadedFiles: [...dependencies.filesToSend.getDownloadedFiles()],
      },
      dependencies.onStatusChanged,
    );
    this.content = new Mp3LibraryContent({
      ...dependencies,
      state: this.state,
      getStorage: () => this.storage,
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

  /** True for someone else's library: files are only copied from it, and none are sent to it. */
  get isReadOnly(): boolean {
    return this.kind.abilities.isReadOnly;
  }

  /** True while nothing is copied into the library or from it, and it isn't organized. */
  get isIdle(): boolean {
    return this.state.work === null;
  }

  /** Returns the library's status as last read. */
  getStatus(): Mp3LibraryStatus {
    return this.state.status;
  }

  /** Describes the library to another one that gets a place. */
  describeToOthers(): OtherLibrary {
    const { name, kindId, location } = this.state.status;
    const { locator } = this.keptLibrary.read();
    return { name, kindId, locator, location: this.state.isConnected ? location : null };
  }

  /** Fails plainly while the library is busy: files are copied into it or from it, or organized in it. */
  requireIdle(): void {
    this.state.requireIdle();
  }

  /**
   * Stops the copying the library is busy with: a sending to it, or a copying between it and another one. The
   * file that is being copied is given up, and what was copied stays. Nothing while no copying runs.
   */
  stopCopying(): void {
    if (this.state.work === "sending" || this.state.work === "transferring") {
      this.state.stopWork();
    }
  }

  rename(name: string): void {
    this.keptLibrary.change({ name });
    this.state.changeStatus({ name });
    this.storage
      .rename?.(name)
      .catch((error: unknown) => console.warn("A library's place kept its old name.", error));
  }

  /** Says whether the library's new files are copied to another one by themselves, and to which. */
  setAutomaticCopying(automaticCopying: AutomaticCopying): void {
    this.keptLibrary.change({ automaticCopying });
    this.state.changeStatus({ automaticCopying });
  }

  /**
   * Gives the library another place, which the user chose (see `PlaceChoice.address`). Fails with a plain
   * reason when it can't be there, and while the library is busy.
   */
  async choosePlace(address: string, otherLibraries: readonly OtherLibrary[]): Promise<void> {
    this.requireIdle();
    const choice: PlaceChoice = {
      address,
      libraryName: this.state.status.name,
      locatorBefore: this.keptLibrary.read().locator,
      otherLibraries,
    };
    const place = await this.kind.takePlace(choice);
    // Files may be sent to it by themselves since
    this.requireIdle();
    await this.usePlace(place);
  }

  /** Makes a place the library's (see `LibraryKind.takePlace`). */
  async usePlace({ locator, location, isAnotherPlace }: TakenPlace): Promise<void> {
    if (isAnotherPlace) {
      this.forgetPlace();
    }
    this.keptLibrary.change({ locator });
    this.storage = this.openStorage(location);
    this.isStorageNew = true;
    // The files that arrived before are another place's
    this.state.changeStatus({ arrivedFiles: [] });
    await this.dependencies.refreshAll();
  }

  /** Forgets what is kept of the library's place and the files there: it isn't the library's any more. */
  forgetPlace(): void {
    this.rememberedSpace.forget();
    this.dependencies.seenFiles.forgetLibrary(this.id);
    this.storage.forget?.();
  }

  /**
   * Lets whoever has a link see and download the library's files, also those that come later; returns the
   * link. Fails plainly while the library isn't connected.
   */
  async share(): Promise<string> {
    this.state.requireConnected();
    const sharedLink = await this.storage.share?.();
    if (sharedLink === undefined) {
      throw new PlainFailure("This MP3 library can't be shared.");
    }
    return sharedLink;
  }

  /** Takes back what `share` allows. Fails plainly while the library isn't connected. */
  async stopSharing(): Promise<void> {
    this.state.requireConnected();
    await this.storage.stopSharing?.();
  }

  /** Looks at the library's storage, and reads its room and which files wait for it. */
  async refresh(): Promise<void> {
    const { state, sender, storage } = this;
    const { isKnown, space, ...place } = await storage.look();
    const isJustConnected =
      place.presence === "connected" && (this.isStorageNew || !state.isConnected);
    if (isJustConnected && state.work === null) {
      // Before the library shows as connected, so no other work begins in it meanwhile
      await storage.removeUnfinishedFiles?.();
    }
    if (storage !== this.storage) {
      // The library got another place meanwhile: the next reading is of that one
      return;
    }
    this.isStorageNew = false;
    const isFileArrived =
      this.dependencies.filesToSend.getDownloadedFiles().length >
      state.status.downloadedFiles.length;
    state.changeStatus({
      isKnown,
      ...place,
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
      // Notes what was deleted from it meanwhile, also while no page shows it
      void this.content.list();
      sender.noteConnectedAnew();
    }
    if (isJustConnected || isFileArrived) {
      sender.sendMarkedFilesIfReady();
    }
  }

  /** Has the library's list read again: what Organize would do with its files has changed. */
  noteOrganizingRulesChanged(): void {
    if (this.kind.abilities.canBeOrganized) {
      this.state.changeStatus({ contentRevision: this.state.nextContentRevision });
    }
  }

  /**
   * Keeps the library for a copying between it and another one, until `endTransfer`: nothing else changes
   * its files meanwhile. Fails plainly while the library isn't connected, or is busy.
   *
   * @returns The signal that fires when the user stops the copying in this library (see `stopCopying`).
   */
  startTransfer(): AbortSignal {
    this.state.requireConnected();
    const stopSignal = this.state.startWork("transferring");
    this.state.changeStatus({ transferFailureReason: null });
    return stopSignal;
  }

  /**
   * Shows how far a copying between the library and another one is.
   *
   * @param freeBytes The library's free space as far as the copying into it is (see `CopyingReport`).
   */
  showTransfer(transfer: TransferProgress, freeBytes?: number | null): void {
    const { state } = this;
    const isRoomTold = freeBytes !== undefined && state.isConnected;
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

  /** Opens the storage at the library's place. */
  private openStorage(location?: string): LibraryStorage {
    return this.kind.openStorage(
      {
        getLocator: () => this.keptLibrary.read().locator,
        onChanged: () => void this.dependencies.refreshAll(),
      },
      location,
    );
  }

  /**
   * Returns the free space to show: as just read, but while files are copied into the library what the
   * copying tells (see `CopyingReport.freeBytes`). Null while the library isn't connected.
   */
  private pickFreeBytes(space: StorageSpace | null): number | null {
    if (space === null) {
      return null;
    }
    return (this.content.isFilling ? this.state.status.freeBytes : null) ?? space.freeBytes;
  }

  /**
   * Remembers the room of the connected library as just read; returns the room it had when last connected
   * while it isn't (or can't be read), null otherwise.
   */
  private updateRememberedSpace(space: StorageSpace | null): RememberedDriveSpace | null {
    if (space !== null) {
      this.rememberedSpace.note(space);
      return null;
    }
    this.rememberedSpace.keepLatest();
    return this.rememberedSpace.read();
  }
}
