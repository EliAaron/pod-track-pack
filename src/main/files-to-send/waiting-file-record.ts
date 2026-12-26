/**
 * What the app keeps of a file in the waiting folder: where it came from, and how far it is on its way to
 * the MP3 libraries.
 */
export interface WaitingFileRecord {
  /** The channel it was downloaded for; null for none. */
  channelId: string | null;
  /** The libraries the user chose for it, by their ids; null where its channel decides. */
  chosenLibraryIds: string[] | null;
  /** The libraries it was sent to, by their ids. */
  sentToLibraryIds: string[];
  /** The libraries whose To send it was deleted from, by their ids. */
  declinedByLibraryIds: string[];
  /**
   * True once no library waited for it any more: from then on it waits for none, also where its copy on
   * the computer stays and its channel goes to another library later.
   */
  isDone: boolean;
}

/** The record of a file nothing is kept of. */
export const NEW_WAITING_FILE_RECORD: WaitingFileRecord = {
  channelId: null,
  chosenLibraryIds: null,
  sentToLibraryIds: [],
  declinedByLibraryIds: [],
  isDone: false,
};

/**
 * What becomes of a file's copy on the computer once no library waits for it: it stays, is removed for
 * good, or goes to the Recycle Bin.
 */
type ComputerCopyFate = "kept" | "removed" | "recycled";

/**
 * Returns the ids of the libraries a file still waits for, of those it goes to: the ones that neither have
 * it nor declined it.
 */
export function findWaitingLibraryIds(
  record: WaitingFileRecord,
  destinationLibraryIds: readonly string[],
): string[] {
  if (record.isDone) {
    return [];
  }
  return destinationLibraryIds.filter(
    (libraryId) =>
      !record.sentToLibraryIds.includes(libraryId) &&
      !record.declinedByLibraryIds.includes(libraryId),
  );
}

/**
 * Decides what becomes of the computer's copy of a file no library waits for any more. One that was sent
 * is removed, or stays where the user wants that; one that no library has goes to the Recycle Bin, so it
 * can still be brought back.
 */
export function decideComputerCopy(
  record: WaitingFileRecord,
  isRemovedOnceSent: boolean,
): ComputerCopyFate {
  if (record.sentToLibraryIds.length === 0) {
    return "recycled";
  }
  return isRemovedOnceSent ? "removed" : "kept";
}
