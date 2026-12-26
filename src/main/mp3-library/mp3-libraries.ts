import { basename } from "node:path";
import type { Download, DownloadsStatus } from "@shared/downloads/download";
import type { Unsubscribe } from "@shared/ipc/subscription";
import {
  changeChosenLibraryIds,
  type DestinationChoices,
} from "@shared/mp3-library/library-destinations";
import type { Mp3LibrariesStatus } from "@shared/mp3-library/mp3-library";
import type { NewMp3Library } from "@shared/mp3-library/mp3-library-ipc";
import {
  mp3LibraryOrganizingSettingsSection,
  mp3LibrarySendingSettingsSection,
} from "@shared/mp3-library/mp3-library-settings";
import { Listeners } from "../events/listeners";
import { PlainFailure } from "../failures/plain-failure";
import { FilesToSend } from "../files-to-send/files-to-send";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { SettingsStore } from "../settings/settings-store";
import { SoundTagReader } from "../sound-files/sound-tag-reader";
import type { ChannelStore } from "../stores/channel-store";
import { KeptMp3Libraries, type KeptMp3LibraryRecord } from "./kept-mp3-libraries";
import { Mp3Library } from "./mp3-library";
import { takeMp3LibraryFolder, type TakenMp3LibraryFolder } from "./mp3-library-folder-choice";
import type { SeenFiles } from "./seen-files";

/** How often the MP3 libraries are looked for and their status read again. */
const REFRESH_INTERVAL_MILLISECONDS = 4000;

/** What the MP3 libraries need from the rest of the app. */
interface Mp3LibrariesDependencies {
  settingsStore: SettingsStore;
  /** The channels, which say what libraries their files go to. */
  channelStore: ChannelStore;
  seenFiles: SeenFiles;
  /** Returns the folder finished MP3 files wait in. */
  getWaitingFolderPath: () => string;
  /** Gives ffmpeg, which changes files' tags when they are organized. */
  helperPrograms: HelperProgramProvider;
  /**
   * The downloads: one for the MP3 libraries can be marked before its file is there, and its finished file
   * joins the waiting files.
   */
  downloads: {
    getStatus(): Pick<DownloadsStatus, "downloads">;
    subscribeToFinished(listener: (download: Download) => void): Unsubscribe;
  };
}

/**
 * The MP3 libraries: which there are, and their status for the pages, read every few seconds. Each does
 * its own work (see `Mp3Library`), at the same time as another; the files to send are read once for all.
 */
export class Mp3Libraries {
  private readonly statusListeners = new Listeners<Mp3LibrariesStatus>();
  private readonly keptLibraries: KeptMp3Libraries;
  private readonly tagReader = new SoundTagReader();
  private readonly filesToSend: FilesToSend;
  private libraries: readonly Mp3Library[];
  /** The reading of the status that runs now, if one does. */
  private runningRefresh: Promise<void> | null = null;
  /** True from a change of the status until it is told. */
  private isStatusToldSoon = false;

  constructor(private readonly dependencies: Mp3LibrariesDependencies) {
    const { settingsStore, channelStore, downloads } = dependencies;
    this.keptLibraries = new KeptMp3Libraries(settingsStore);
    this.filesToSend = new FilesToSend({
      ...dependencies,
      tagReader: this.tagReader,
      getDestinationChoices: () => this.getDestinationChoices(),
      getDownloads: () => downloads.getStatus().downloads,
      isComputerCopyRemoved: () =>
        settingsStore.loadSection(mp3LibrarySendingSettingsSection).isComputerCopyRemoved,
    });
    this.libraries = this.keptLibraries.getRecords().map((record) => this.createLibrary(record));
    settingsStore.onSectionSaved(mp3LibraryOrganizingSettingsSection.name, () =>
      this.libraries.forEach((library) => library.noteOrganizingRulesChanged()),
    );
    channelStore.subscribe(() => this.noteDestinationsChanged());
    downloads.subscribeToFinished((download) => this.noteDownloadFinished(download));
  }

  /** Starts looking for the MP3 libraries, now and every few seconds while the app runs. */
  start(): void {
    void this.refresh();
    setInterval(() => void this.refresh(), REFRESH_INTERVAL_MILLISECONDS);
  }

  /** Returns the libraries' status as last read. */
  getStatus(): Mp3LibrariesStatus {
    return { libraries: this.libraries.map((library) => library.getStatus()) };
  }

  /** Calls the listener with the status whenever it changes. */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  /** Returns a library by its id; undefined when there is none (it was removed meanwhile). */
  findLibrary(libraryId: string): Mp3Library | undefined {
    return this.libraries.find(({ id }) => id === libraryId);
  }

  /** Returns a library by its id. Fails plainly when there is none (it was removed meanwhile). */
  getLibrary(libraryId: string): Mp3Library {
    const library = this.findLibrary(libraryId);
    if (library === undefined) {
      throw new PlainFailure("This MP3 library was removed.");
    }
    return library;
  }

  /** Returns what a file's libraries are found among: the channels, and the libraries there are. */
  getDestinationChoices(): DestinationChoices {
    return {
      channels: this.dependencies.channelStore.getChannels(),
      libraryIds: this.libraries.map((library) => library.id),
    };
  }

  /**
   * Adds a library: a folder with a name, and the channels whose files go to it too from now on. Fails
   * with a plain reason when the folder can't be an MP3 library's, or another library has the name.
   */
  async addLibrary({ name, folderPath, channelIds }: NewMp3Library): Promise<void> {
    const freeName = this.requireFreeName(name, null);
    const folder = await this.takeFolder(folderPath, null);
    const library = this.createLibrary(this.keptLibraries.add(freeName));
    this.libraries = [...this.libraries, library];
    this.setLibraryChannels(library.id, channelIds);
    await library.useFolder(folder);
  }

  /**
   * Has the files of exactly the given channels go to a library from now on, the ones that still wait too.
   * A channel that goes to no other library keeps going to it.
   */
  setLibraryChannels(libraryId: string, channelIds: readonly string[]): void {
    const { channelStore } = this.dependencies;
    const { libraryIds } = this.getDestinationChoices();
    channelStore.replaceAll(
      channelStore.getChannels().map((channel) => ({
        ...channel,
        mp3LibraryIds: changeChosenLibraryIds(
          channel.mp3LibraryIds,
          { libraryId, isChosen: channelIds.includes(channel.id) },
          libraryIds,
        ),
      })),
    );
  }

  /** Gives a library another name. Fails plainly when another one has it. */
  renameLibrary(libraryId: string, name: string): void {
    this.getLibrary(libraryId).rename(this.requireFreeName(name, libraryId));
  }

  /**
   * Forgets a library; its files stay where they are. A channel that went to it alone goes to the first
   * library from then on. Fails plainly for the last library, and while it is busy.
   */
  removeLibrary(libraryId: string): void {
    this.getLibrary(libraryId).requireIdle();
    if (this.libraries.length === 1) {
      throw new PlainFailure("The last MP3 library can't be removed.");
    }
    this.libraries = this.libraries.filter(({ id }) => id !== libraryId);
    this.keptLibraries.remove(libraryId);
    this.dependencies.seenFiles.forgetLibrary(libraryId);
    this.noteStatusChanged();
    this.noteDestinationsChanged();
  }

  /**
   * Gives a library another folder: marks the folder and remembers it. Fails with a plain reason when it
   * can't be an MP3 library's, and while the library is busy.
   */
  async chooseFolder(libraryId: string, folderPath: string): Promise<void> {
    const library = this.getLibrary(libraryId);
    library.requireIdle();
    const folder = await this.takeFolder(folderPath, library);
    // Files may be sent to it by themselves since
    library.requireIdle();
    await library.useFolder(folder);
  }

  private createLibrary(record: KeptMp3LibraryRecord): Mp3Library {
    const { settingsStore, ...dependencies } = this.dependencies;
    return new Mp3Library(record, {
      ...dependencies,
      filesToSend: this.filesToSend,
      tagReader: this.tagReader,
      getOrganizingSettings: () => settingsStore.loadSection(mp3LibraryOrganizingSettingsSection),
      refreshAll: () => this.refreshAfterChange(),
      onStatusChanged: () => this.noteStatusChanged(),
    });
  }

  /** Marks a folder for a library (null for a new one), apart from the folders in use. */
  private async takeFolder(
    folderPath: string,
    library: Mp3Library | null,
  ): Promise<TakenMp3LibraryFolder> {
    // Looked for now: one that was connected a moment ago counts too
    await this.refreshAfterChange();
    return takeMp3LibraryFolder(folderPath, {
      waitingFolderPath: this.dependencies.getWaitingFolderPath(),
      otherLibraries: this.libraries
        .filter((otherLibrary) => otherLibrary !== library)
        .map((otherLibrary) => ({
          ...otherLibrary.getStatus(),
          markerId: otherLibrary.getMarkerId(),
        })),
    });
  }

  /** Returns a library's new name, tidied. Fails plainly for an empty one, and one another library has. */
  private requireFreeName(name: string, libraryId: string | null): string {
    const tidyName = name.trim();
    if (tidyName === "") {
      throw new PlainFailure("Enter a name.");
    }
    const isTaken = this.getStatus().libraries.some(
      (library) =>
        library.id !== libraryId && library.name.toLowerCase() === tidyName.toLowerCase(),
    );
    if (isTaken) {
      throw new PlainFailure("Another MP3 library has this name.");
    }
    return tidyName;
  }

  /** Takes in that files go to other libraries than before: a channel's or the list of libraries changed. */
  private noteDestinationsChanged(): void {
    this.libraries.forEach((library) => library.sender.noteDestinationsChanged());
    void this.filesToSend.releaseUnneededFiles();
  }

  /** Lets the finished file of a download for the MP3 libraries join the waiting files. */
  private noteDownloadFinished(download: Download): void {
    if (download.form !== "sound" || download.filePath === null) {
      return;
    }
    const { albumName, filePath } = download;
    this.filesToSend.noteDownloaded(download, filePath);
    this.dependencies.seenFiles.noteDownloaded({ albumName, name: basename(filePath) });
    void this.refreshAfterChange();
  }

  /** Reads the status again. A call that comes while a reading runs gets that one instead. */
  private refresh(): Promise<void> {
    this.runningRefresh ??= this.readStatus()
      .catch((error: unknown) =>
        console.error("The MP3 libraries' status could not be read.", error),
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

  /** Reads the files that wait, then looks for each library and reads its room. */
  private async readStatus(): Promise<void> {
    await this.filesToSend.read();
    await Promise.all(this.libraries.map((library) => library.refresh()));
    await this.filesToSend.releaseUnneededFiles();
  }

  /** Tells of the status, once for all that changes at the same time: a copying shows in two libraries. */
  private noteStatusChanged(): void {
    if (this.isStatusToldSoon) {
      return;
    }
    this.isStatusToldSoon = true;
    queueMicrotask(() => {
      this.isStatusToldSoon = false;
      this.statusListeners.notify(this.getStatus());
    });
  }
}
