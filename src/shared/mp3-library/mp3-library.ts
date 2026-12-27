import type { WorkTimes } from "@shared/timing/work-times";
import type { GoneFile } from "./gone-files";
import {
  NO_MP3_LIBRARY_PLACE,
  type Mp3LibraryAbilities,
  type Mp3LibraryKindId,
  type Mp3LibraryPlace,
} from "./mp3-library-kinds";
import {
  createSendWhenReadyMarks,
  type DownloadedFile,
  type SendWhenReadyMarks,
} from "./send-when-ready";

/** The finished MP3 files that wait on the computer to be sent to an MP3 library. */
export interface WaitingFiles {
  count: number;
  sizeBytes: number;
  /** The files by the album they will be in; each file's path is the one below the waiting folder. */
  albums: Mp3LibraryAlbum[];
}

/** A file on its way into an MP3 library, or just arrived there. */
interface FileComingIn {
  /** The id of the MP3 library it is copied from; null for one of the files to send. */
  sourceLibraryId: string | null;
  /** Its path below the folder it is copied from: that library's, or the waiting folder. */
  sourceRelativePath: string;
  /** The path it gets in the MP3 library, below its folder. */
  relativePath: string;
  /** Its file name. */
  name: string;
  /** The album it counts in (see `Mp3LibraryAlbum`). */
  albumName: string;
  sizeBytes: number;
}

/** The file that is copied into an MP3 library now. */
export interface CopyingFile extends FileComingIn {
  /** How much of it is copied so far. */
  copiedBytes: number;
}

/** A file that was copied into the MP3 library. */
export interface ArrivedFile extends FileComingIn {
  /** The `contentRevision` from which a reading of the MP3 library's folder has the file. */
  arrivedAtRevision: number;
}

/** How far a copying of files into an MP3 library is. */
export interface CopyingProgress {
  /** How many files have been copied so far. */
  copiedCount: number;
  totalCount: number;
  /** The name of the file being copied now; of the last one once all are copied. */
  currentFileName: string;
  /** The file being copied now, with how far its copy is; null before the first and once all are copied. */
  currentFile: CopyingFile | null;
  /** How much has been copied so far, of the file being copied too. */
  copiedBytes: number;
  /** How much is copied in all. */
  totalBytes: number;
  /** When the copying began and is expected to end. */
  times: WorkTimes;
}

/**
 * What files are copied between two MP3 libraries for: a Sync, which copies in both directions, or a Copy
 * or a Move of files the user named.
 */
export type TransferKind = "sync" | "copy" | "move";

/** How far a copying of files between two MP3 libraries is, in both directions together. */
export interface TransferProgress extends CopyingProgress {
  kind: TransferKind;
  /** The id of the library the files are copied from now. */
  sourceLibraryId: string;
  /** The id of the library they are copied to now. */
  targetLibraryId: string;
}

/** How far a copying is (0 to 1): by the bytes copied, or by the files where they are all empty. */
export function readCopyingDoneFraction(
  copying: Pick<CopyingProgress, "copiedCount" | "totalCount" | "copiedBytes" | "totalBytes">,
): number {
  return copying.totalBytes > 0
    ? copying.copiedBytes / copying.totalBytes
    : copying.copiedCount / Math.max(1, copying.totalCount);
}

/** How far an organizing of the MP3 library's files is. */
export interface OrganizingProgress {
  /** How many of the files to change are done. */
  organizedCount: number;
  totalCount: number;
  /** The file being changed now; empty once all are done. */
  currentFileName: string;
  /**
   * How far the whole organizing is (0 to 1), by how much work each file is: rewriting a file for its
   * tags weighs as much as the file is large, moving one weighs little.
   */
  doneFraction: number;
  /** When the organizing began and is expected to end. */
  times: WorkTimes;
}

/** Whether an MP3 library's new files are copied to another one by themselves ("Copy automatically"). */
export interface AutomaticCopying {
  isOn: boolean;
  /** The id of the library they are copied to; null while none was chosen. */
  targetLibraryId: string | null;
}

/** An MP3 library whose files are copied to another one only when the user does that. */
export const NO_AUTOMATIC_COPYING: AutomaticCopying = { isOn: false, targetLibraryId: null };

/** How much room the MP3 library's drive had when the MP3 library was last connected. */
export interface RememberedDriveSpace {
  freeBytes: number;
  totalBytes: number;
  readAtMilliseconds: number;
}

/** An MP3 library as the pages show it. */
export interface Mp3LibraryStatus extends Mp3LibraryPlace {
  id: string;
  /** The name the user gave it. */
  name: string;
  kindId: Mp3LibraryKindId;
  abilities: Mp3LibraryAbilities;
  /**
   * True once the MP3 library was looked for; until then the rest says nothing yet (e.g. that it isn't
   * connected may only not be read yet).
   */
  isKnown: boolean;
  /**
   * The MP3 library's free space, while files are copied into it as far as the copying is; null while it
   * isn't connected.
   */
  freeBytes: number | null;
  /** The MP3 library's whole size; null while it isn't connected. */
  totalBytes: number | null;
  /**
   * The room it had when it was last connected; null while it is connected, or when that isn't known.
   */
  rememberedSpace: RememberedDriveSpace | null;
  /** The files that wait to be sent to it: one that goes to several libraries waits for each. */
  waitingFiles: WaitingFiles;
  /** Which of the files to send are sent by themselves once they are ready. */
  sendWhenReady: SendWhenReadyMarks;
  /**
   * The downloads of this run of the app whose finished files took their places among the waiting files
   * (of any library), in the order they did: a download for an MP3 library that isn't listed here is still
   * to come.
   */
  downloadedFiles: DownloadedFile[];
  /** The sending in progress; null while none runs. */
  sending: CopyingProgress | null;
  /** Why the last sending didn't send everything, in plain words; null when it did (or none ran yet). */
  sendingFailureReason: string | null;
  /**
   * The files that were copied into the library last, by a sending or from another library (what is in
   * progress too), in the order they came: its list marks them as new. Emptied when the next copying into
   * it starts.
   */
  arrivedFiles: ArrivedFile[];
  /** The organizing of the MP3 library's files in progress; null while none runs. */
  organizing: OrganizingProgress | null;
  /** Whether its new files are copied to another library by themselves, and to which. */
  automaticCopying: AutomaticCopying;
  /** The copying between it and another library in progress; null while none runs. */
  transfer: TransferProgress | null;
  /**
   * What the last copying between it and another library couldn't do, in plain words; null when it did all
   * (or none ran yet). Both libraries have it, until one is connected anew.
   */
  transferFailureReason: string | null;
  /**
   * Counts up whenever what is in the MP3 library may have changed, what is known of the files that aren't,
   * or what Organize would do with them, so its list is read again.
   */
  contentRevision: number;
}

/** The MP3 libraries as the pages show them, in the order they were added. */
export interface Mp3LibrariesStatus {
  libraries: Mp3LibraryStatus[];
  /** The kinds that a library can be added of. */
  offeredKindIds: Mp3LibraryKindId[];
}

/**
 * What Organize changes in a file, by the organizing settings (`mp3LibraryOrganizingSettingsSection`). Each
 * part is null when it stays as it is.
 */
export interface PlannedFileChanges {
  /** The folder it moves into, directly in the MP3 library's folder. */
  folderName: string | null;
  /** The name it gets, extension included. */
  fileName: string | null;
  /** The album tag it gets. */
  albumTag: string | null;
  /** The title tag it gets. */
  titleTag: string | null;
}

/** One sound file in the MP3 library, or waiting to be sent to it. */
export interface Mp3LibraryFile {
  /**
   * Its path below the MP3 library's folder (or the waiting folder), e.g. "Health\19.12 Sleep.mp3": how a
   * request names it.
   */
  relativePath: string;
  /** Its file name. */
  name: string;
  /** The album its tags name; null when they name none. */
  albumTag: string | null;
  /** The title its tags give it; null when they give none. */
  titleTag: string | null;
  /** The link of the page it came from, where its tags hold one; null otherwise. */
  pageUrl: string | null;
  /** What Organize changes in it; null when it is left as it is. */
  plannedChanges: PlannedFileChanges | null;
  sizeBytes: number;
}

/**
 * An album in the MP3 library, as MP3 players group files: by their album tag. A file without one counts
 * in the album named as the folder it lies in.
 */
export interface Mp3LibraryAlbum {
  /** The album's name; empty for the files with neither an album tag nor a folder of their own. */
  name: string;
  files: Mp3LibraryFile[];
}

/** What a reading of an MP3 library found. */
export interface Mp3LibraryListing {
  albums: Mp3LibraryAlbum[];
  /**
   * False when a part of it couldn't be read (or all, while the library isn't connected): files that are
   * there may be missing.
   */
  isWhole: boolean;
  /** The files that were there, or were to come, and aren't there. */
  goneFiles: GoneFile[];
}

/** The listing of an MP3 library that can't be read, as it isn't connected. */
export const UNREAD_MP3_LIBRARY_LISTING: Mp3LibraryListing = {
  albums: [],
  isWhole: false,
  goneFiles: [],
};

/** An MP3 library's status until it was looked for (and, in a page, until that has arrived). */
export const UNKNOWN_MP3_LIBRARY_STATUS: Mp3LibraryStatus = {
  id: "",
  name: "",
  kindId: "folder",
  abilities: {
    canChooseFolder: false,
    canBeOrganized: false,
    canBeShared: false,
    isReadOnly: false,
    trashName: null,
  },
  isKnown: false,
  ...NO_MP3_LIBRARY_PLACE,
  freeBytes: null,
  totalBytes: null,
  rememberedSpace: null,
  waitingFiles: { count: 0, sizeBytes: 0, albums: [] },
  sendWhenReady: createSendWhenReadyMarks(false),
  downloadedFiles: [],
  arrivedFiles: [],
  sending: null,
  sendingFailureReason: null,
  organizing: null,
  automaticCopying: NO_AUTOMATIC_COPYING,
  transfer: null,
  transferFailureReason: null,
  contentRevision: 0,
};
