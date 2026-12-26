import { z } from "zod";
import { toFileKey, type FileIdentity } from "@shared/mp3-library/file-key";
import { GONE_FILE_STATES, type GoneFile } from "@shared/mp3-library/gone-files";
import { recordOfValid } from "@shared/settings/setting-schemas";

/** What became of a file in an MP3 library: it was there at the last reading, or see `GoneFileState`. */
const SEEN_FILE_STATES = ["there", ...GONE_FILE_STATES] as const;

/** One of the things that became of a file in an MP3 library. */
export type SeenFileState = (typeof SEEN_FILE_STATES)[number];

/** A file, with what became of it in each MP3 library that had it or was to get it, by the library's id. */
export interface SeenFile extends FileIdentity {
  statesByLibraryId: Record<string, SeenFileState>;
}

/** A stored file of the list. */
export const seenFileSchema: z.ZodType<SeenFile, unknown> = z.object({
  albumName: z.string(),
  name: z.string().min(1),
  statesByLibraryId: recordOfValid(z.enum(SEEN_FILE_STATES)).catch({}),
});

/** Where the list is kept between the app's runs. */
interface SeenFileStorage {
  load(): SeenFile[];
  save(files: readonly SeenFile[]): void;
}

/**
 * The files seen in the MP3 libraries, so that one that is gone from a library is known to be deleted
 * there, also outside the app (e.g. on the player itself), and not to be new to it.
 */
export class SeenFiles {
  private filesByKey: ReadonlyMap<string, SeenFile>;

  constructor(private readonly storage: SeenFileStorage) {
    this.filesByKey = new Map(storage.load().map((file) => [toFileKey(file), file]));
  }

  /**
   * Notes what a library has now. A file that is in no library any more, and waits for none, is forgotten:
   * a later one of its name is a new file.
   *
   * @param listedFiles All the library's files, as a reading of the whole of it found them.
   * @param waitingFileKeys The files that wait for any library, as `toFileKey` names them.
   */
  noteReading(
    libraryId: string,
    listedFiles: readonly FileIdentity[],
    waitingFileKeys: ReadonlySet<string>,
  ): void {
    const listedKeys = new Set(listedFiles.map(toFileKey));
    const files = [...this.filesByKey].map(([key, file]) =>
      !listedKeys.has(key) && file.statesByLibraryId[libraryId] === "there"
        ? changeState(file, libraryId, "deleted")
        : file,
    );
    const filesWithListed = this.addStates(files, libraryId, listedFiles, "there");
    this.keep(
      filesWithListed.filter(
        (file) =>
          Object.values(file.statesByLibraryId).includes("there") ||
          waitingFileKeys.has(toFileKey(file)),
      ),
    );
  }

  /** Notes that a file was copied into a library. */
  noteArrived(libraryId: string, file: FileIdentity): void {
    this.keep(this.addStates([...this.filesByKey.values()], libraryId, [file], "there"));
  }

  /** Notes that a file leaves a library for another one, as the user moved it there. */
  noteMoved(libraryId: string, file: FileIdentity): void {
    this.keep(this.addStates([...this.filesByKey.values()], libraryId, [file], "moved"));
  }

  /** Notes that files were deleted from a library's To send; those the library has already are there. */
  noteDeclined(libraryId: string, files: readonly FileIdentity[]): void {
    const filesNotThere = files.filter(
      (file) => this.filesByKey.get(toFileKey(file))?.statesByLibraryId[libraryId] !== "there",
    );
    this.keep(this.addStates([...this.filesByKey.values()], libraryId, filesNotThere, "declined"));
  }

  /** Returns the files that aren't in a library, though they were there or were to come. */
  listGoneFiles(libraryId: string): GoneFile[] {
    return [...this.filesByKey.values()].flatMap(({ albumName, name, statesByLibraryId }) => {
      const state = statesByLibraryId[libraryId];
      return state === undefined || state === "there" ? [] : [{ albumName, name, state }];
    });
  }

  /** Notes that a file was downloaded (again): it is new to every library that doesn't have it. */
  noteDownloaded(downloadedFile: FileIdentity): void {
    const seenFile = this.filesByKey.get(toFileKey(downloadedFile));
    if (seenFile === undefined) {
      return;
    }
    const statesThere = Object.entries(seenFile.statesByLibraryId).filter(
      ([, state]) => state === "there",
    );
    this.keep(
      [...this.filesByKey.values()].map((file) =>
        file === seenFile ? { ...file, statesByLibraryId: Object.fromEntries(statesThere) } : file,
      ),
    );
  }

  /** Forgets what was seen in a library: it was removed, or got another folder. */
  forgetLibrary(libraryId: string): void {
    this.keep(
      [...this.filesByKey.values()].map((file) => ({
        ...file,
        statesByLibraryId: Object.fromEntries(
          Object.entries(file.statesByLibraryId).filter(([id]) => id !== libraryId),
        ),
      })),
    );
  }

  /** Returns the files with those added to a library's in the given state. */
  private addStates(
    files: readonly SeenFile[],
    libraryId: string,
    addedFiles: readonly FileIdentity[],
    state: SeenFileState,
  ): SeenFile[] {
    const filesByKey = new Map(files.map((file) => [toFileKey(file), file]));
    for (const { albumName, name } of addedFiles) {
      const key = toFileKey({ albumName, name });
      const file = filesByKey.get(key) ?? { albumName, name, statesByLibraryId: {} };
      filesByKey.set(key, changeState(file, libraryId, state));
    }
    return [...filesByKey.values()];
  }

  /** Keeps the files that something is known of, and writes them where that changed anything. */
  private keep(files: readonly SeenFile[]): void {
    const knownFiles = files.filter((file) => Object.keys(file.statesByLibraryId).length > 0);
    if (JSON.stringify(knownFiles) !== JSON.stringify([...this.filesByKey.values()])) {
      this.filesByKey = new Map(knownFiles.map((file) => [toFileKey(file), file]));
      this.storage.save(knownFiles);
    }
  }
}

function changeState(file: SeenFile, libraryId: string, state: SeenFileState): SeenFile {
  return { ...file, statesByLibraryId: { ...file.statesByLibraryId, [libraryId]: state } };
}
