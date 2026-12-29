import type { FileIdentity } from "@shared/mp3-library/file-key";
import type { Mp3LibraryFile, OrganizingProgress } from "@shared/mp3-library/mp3-library";
import type { FoundLibraryPlace } from "@shared/mp3-library/mp3-library-ipc";
import type {
  Mp3LibraryAbilities,
  Mp3LibraryKindId,
  Mp3LibraryPlace,
} from "@shared/mp3-library/mp3-library-kinds";
import type { OpenedFile } from "../files/opened-file";
import type { SoundFileTags } from "../sound-files/sound-tag-reader";

/** What is kept of where a library is, in its kind's own terms; empty while no place was chosen for it. */
export type LibraryLocator = Readonly<Record<string, string>>;

/** How much room a storage has. */
export interface StorageSpace {
  freeBytes: number;
  totalBytes: number;
}

/** How a storage stands, as it tells when it is looked at. */
export interface StorageLook extends Mp3LibraryPlace {
  /** False while it isn't known yet whether it is there: the rest says nothing then. */
  isKnown: boolean;
  /** Its room; null while it isn't connected, or when that can't be read. */
  space: StorageSpace | null;
}

/** What a listing of a storage found. */
export interface StorageListing {
  files: Mp3LibraryFile[];
  /**
   * False when a part of it couldn't be read (or it was disconnected meanwhile): files that are there may be
   * missing, or count in another album.
   */
  isWhole: boolean;
  /**
   * The files that were there before, aren't seen now, and may still be there: none of them counts as
   * deleted. Not given for a storage where what isn't seen is gone.
   */
  unseenFiles?: readonly FileIdentity[];
}

/** A file to put into a storage. */
export interface FileToStore {
  /** The path it gets below the library's folder, e.g. "Health\19.12 Sleep.mp3". */
  relativePath: string;
  /** Its tags, for a storage that keeps them beside its files. */
  tags: SoundFileTags;
}

/** How a file is put into a storage, and who follows that. */
export interface StoringOptions {
  /** Told how much of the file is stored, as it goes. */
  onStoredBytes: (storedBytes: number) => void;
  /** Fires when the user stops the copying: the file is then given up, and the storing fails. */
  stopSignal?: AbortSignal;
}

/** Thrown when a storage has no room for a file. */
export class NoRoomInStorage extends Error {}

/**
 * Where the files of one MP3 library are (e.g. a folder), behind the interface that sending, Sync, and the
 * pages use. A file is named by its path below the library's folder. What goes wrong is thrown as a
 * `PlainFailure` where the user can do something with the reason.
 */
export interface LibraryStorage {
  /**
   * Looks whether the storage is there, and what room it has. It answers soon, as the status of every library
   * waits for it: a storage that has to ask for long tells what it knows meanwhile, and that it changed
   * later (see `LibraryPlaceRecord.onChanged`).
   */
  look(): Promise<StorageLook>;

  /** Asks whether the storage is still where it was last found. */
  isConnected(): Promise<boolean>;

  /** Reads the room it has now; null when it can't be read. */
  readSpace(): Promise<StorageSpace | null>;

  /** Lists every sound file in it, with its tags and what Organize would change. */
  listFiles(): Promise<StorageListing>;

  /**
   * Opens one of its files to be read; returns null when the file is gone.
   *
   * @param stopSignal Fires when the user stops the copying: the opening then fails where it would wait.
   */
  openFile(relativePath: string, stopSignal?: AbortSignal): Promise<OpenedFile | null>;

  /**
   * Called before files are put into it: fails plainly when none can be. Not there where nothing but the
   * connection can be in the way.
   *
   * @param stopSignal Fires when the user stops the copying: it then fails where it would wait.
   */
  prepareForFiles?(stopSignal?: AbortSignal): Promise<void>;

  /**
   * Puts a file into it, in place of one of the same path. It has the file only once all of it was stored and
   * checked. Fails with `NoRoomInStorage` when there is no room for it.
   */
  putFile(file: FileToStore, source: OpenedFile, options: StoringOptions): Promise<void>;

  /**
   * Deletes files, to the storage's trash where it has one. Returns how many couldn't be deleted (one that is
   * gone already counts as deleted). Fails plainly when the storage was disconnected meanwhile, as its files
   * only look deleted then.
   */
  deleteFiles(relativePaths: readonly string[]): Promise<number>;

  /**
   * Removes what work that was cut off left of its files. Called when the storage is found again, while no
   * work is under way in it. Not there where nothing can be left.
   */
  removeUnfinishedFiles?(): Promise<void>;

  /**
   * Makes the planned changes of its files (see `Mp3LibraryFile.plannedChanges`); returns how many files
   * couldn't be changed. Not there for a kind that can't be organized.
   */
  organizeFiles?(
    onProgress: (progress: Omit<OrganizingProgress, "times">) => void,
  ): Promise<number>;

  /** Called when the library got another name, for a storage that others see by its name. */
  rename?(libraryName: string): Promise<void>;

  /**
   * Lets whoever has a link see and download the library's files, also those that come later; returns the
   * link. Not there for a kind that can't be shared.
   */
  share?(): Promise<string>;

  /** Takes back what `share` allows. */
  stopSharing?(): Promise<void>;

  /** Called when the library doesn't need the storage any more: forgets what is kept of it on the computer. */
  forget?(): void;
}

/** What a storage knows of its library: what is kept of its place, and whom to tell of a change. */
export interface LibraryPlaceRecord {
  getLocator(): LibraryLocator;
  /** Called when `look` would tell something else than before. */
  onChanged(): void;
}

/** Another library, which a chosen place must not get in the way of. */
export interface OtherLibrary {
  name: string;
  kindId: Mp3LibraryKindId;
  locator: LibraryLocator;
  /** Where it is now; null while it isn't connected. */
  location: string | null;
}

/** A place the user chose for a library. */
export interface PlaceChoice {
  /** What it was chosen by (see `NewMp3Library.address`). */
  address: string;
  libraryName: string;
  /** What is kept of the place the library has so far; empty for a new library. */
  locatorBefore: LibraryLocator;
  otherLibraries: readonly OtherLibrary[];
}

/** A place that is a library's from now on. */
export interface TakenPlace {
  /** What is kept of it, by which it is found again. */
  locator: LibraryLocator;
  /** Where it is now (see `Mp3LibraryPlace.location`). */
  location: string;
  /** False when it is the place the library had already, so what is known of its files still holds. */
  isAnotherPlace: boolean;
}

/** One kind of MP3 library (e.g. a folder), behind the interface that the libraries use. */
export interface LibraryKind {
  readonly id: Mp3LibraryKindId;
  readonly abilities: Mp3LibraryAbilities;
  /** False where the app was built without what the kind needs: no library of it can be added. */
  readonly isOffered: boolean;

  /**
   * Looks a place up before it is made a library's, for the user to see what it is. Fails with a plain
   * reason when it can't be one. Not there for a kind whose places need no looking up.
   */
  lookUpPlace?(choice: Pick<PlaceChoice, "address" | "otherLibraries">): Promise<FoundLibraryPlace>;

  /**
   * Makes a place that the user chose a library's. Fails with a plain reason when it can't be one.
   */
  takePlace(choice: PlaceChoice): Promise<TakenPlace>;

  /**
   * Returns the storage of a library of this kind.
   *
   * @param location Where the place was just taken; not given where that isn't known.
   */
  openStorage(record: LibraryPlaceRecord, location?: string): LibraryStorage;
}

/** The kinds of MP3 library, as the libraries reach them. */
export interface LibraryKindLookup {
  get(kindId: Mp3LibraryKindId): LibraryKind;

  /** Returns the kinds that a library can be added of. */
  listOffered(): Mp3LibraryKindId[];
}
