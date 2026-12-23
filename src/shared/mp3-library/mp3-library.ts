import type { WorkTimes } from "@shared/timing/work-times";

/** The finished MP3 files that wait on the computer to be sent to the MP3 library. */
export interface WaitingFiles {
  count: number;
  sizeBytes: number;
  /** The files by the album they will be in; each file's path is the one below the waiting folder. */
  albums: Mp3LibraryAlbum[];
}

/** How far a sending to the MP3 library is. */
export interface SendingProgress {
  /** How many files have been copied so far. */
  sentCount: number;
  totalCount: number;
  /** The file being copied now. */
  currentFileName: string;
  /** How much has been copied so far, of the file being copied too. */
  sentBytes: number;
  /** How much the sending copies in all. */
  totalBytes: number;
  /** When the sending began and is expected to end. */
  times: WorkTimes;
}

/** How far a sending is (0 to 1): by the bytes copied, or by the files where they are all empty. */
export function readSendingDoneFraction(
  sending: Pick<SendingProgress, "sentCount" | "totalCount" | "sentBytes" | "totalBytes">,
): number {
  return sending.totalBytes > 0
    ? sending.sentBytes / sending.totalBytes
    : sending.sentCount / Math.max(1, sending.totalCount);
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

/** The MP3 library as the pages show it. */
export interface Mp3LibraryStatus {
  /**
   * True once the MP3 library was looked for; until then the rest says nothing yet (e.g. "no folder chosen"
   * may only not be read yet).
   */
  isKnown: boolean;
  /**
   * The chosen folder's path below its drive, e.g. "Podcasts" (empty for the drive itself); null while no
   * folder was chosen.
   */
  chosenPathBelowDrive: string | null;
  /** The MP3 library's folder where it is now, e.g. "F:\Podcasts"; null while it isn't connected. */
  folderPath: string | null;
  /** The MP3 library's free space; null while it isn't connected. */
  freeBytes: number | null;
  /** The MP3 library's whole size; null while it isn't connected. */
  totalBytes: number | null;
  waitingFiles: WaitingFiles;
  /** The sending in progress; null while none runs. */
  sending: SendingProgress | null;
  /** Why the last sending didn't send everything, in plain words; null when it did (or none ran yet). */
  sendingFailureReason: string | null;
  /** The organizing of the MP3 library's files in progress; null while none runs. */
  organizing: OrganizingProgress | null;
  /**
   * Counts up whenever what is in the MP3 library's folder may have changed, or what Organize would do with
   * it, so its list is read again.
   */
  contentRevision: number;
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

/** Returns true when the waiting files take more than the MP3 library's free space (as far as it is known). */
export function isMoreWaitingThanFits(
  status: Pick<Mp3LibraryStatus, "freeBytes" | "waitingFiles">,
): boolean {
  return status.freeBytes !== null && status.waitingFiles.sizeBytes > status.freeBytes;
}

/** The MP3 library's status until the MP3 library was looked for (and, in a page, until that has arrived). */
export const UNKNOWN_MP3_LIBRARY_STATUS: Mp3LibraryStatus = {
  isKnown: false,
  chosenPathBelowDrive: null,
  folderPath: null,
  freeBytes: null,
  totalBytes: null,
  waitingFiles: { count: 0, sizeBytes: 0, albums: [] },
  sending: null,
  sendingFailureReason: null,
  organizing: null,
  contentRevision: 0,
};
