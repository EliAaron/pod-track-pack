/** The finished MP3 files that wait on the computer to be sent to the player. */
export interface WaitingFiles {
  count: number;
  sizeBytes: number;
}

/** How far a sending to the player is. */
export interface SendingProgress {
  /** How many files have been copied so far. */
  sentCount: number;
  totalCount: number;
  /** The file being copied now. */
  currentFileName: string;
}

/** The player as the pages show it. */
export interface PlayerStatus {
  /**
   * True once the player was looked for; until then the rest says nothing yet (e.g. "no folder chosen"
   * may only not be read yet).
   */
  isKnown: boolean;
  /**
   * The chosen folder's path below its drive, e.g. "Podcasts" (empty for the drive itself); null while no
   * folder was chosen.
   */
  chosenPathBelowDrive: string | null;
  /** The player's folder where it is now, e.g. "F:\Podcasts"; null while the player isn't plugged in. */
  folderPath: string | null;
  /** The player's free space; null while it isn't plugged in. */
  freeBytes: number | null;
  /** The player's whole size; null while it isn't plugged in. */
  totalBytes: number | null;
  waitingFiles: WaitingFiles;
  /** The sending in progress; null while none runs. */
  sending: SendingProgress | null;
  /** Why the last sending didn't send everything, in plain words; null when it did (or none ran yet). */
  sendingFailureReason: string | null;
  /** Counts up whenever what is in the player's folder may have changed, so its list is read again. */
  contentRevision: number;
}

/** One file on the player. */
export interface PlayerFile {
  /** Its path below the player's folder, e.g. "Health\2026-12-19 Sleep.mp3": how a request names it. */
  relativePath: string;
  /** Its name inside its album's folder. */
  name: string;
  sizeBytes: number;
}

/** An album on the player: a folder directly in the player's folder, with every file in it. */
export interface PlayerAlbum {
  /** The folder's name; empty for the files that lie directly in the player's folder. */
  name: string;
  files: PlayerFile[];
}

/** Returns true when the waiting files take more than the player's free space (as far as it is known). */
export function isMoreWaitingThanFits(
  status: Pick<PlayerStatus, "freeBytes" | "waitingFiles">,
): boolean {
  return status.freeBytes !== null && status.waitingFiles.sizeBytes > status.freeBytes;
}

/** The player's status until the player was looked for (and, in a page, until that has arrived). */
export const UNKNOWN_PLAYER_STATUS: PlayerStatus = {
  isKnown: false,
  chosenPathBelowDrive: null,
  folderPath: null,
  freeBytes: null,
  totalBytes: null,
  waitingFiles: { count: 0, sizeBytes: 0 },
  sending: null,
  sendingFailureReason: null,
  contentRevision: 0,
};
