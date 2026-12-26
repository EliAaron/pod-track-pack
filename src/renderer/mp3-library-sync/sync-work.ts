import type { SyncAction, SyncActions } from "@shared/mp3-library-sync/sync-plan";
import { sumSizes } from "@/format/sum-sizes";
import type { ListedAlbum, ListedFile } from "@/mp3-library-lists/listed-file";

/** What a Sync does with the files of one of its MP3 libraries. */
export interface SyncWork {
  /** The files it copies to the other library. */
  copiedFiles: readonly ListedFile[];
  /** The files it deletes. */
  deletedFiles: readonly ListedFile[];
}

/** Returns the files of a library's list that a Sync does something with, by what that is. */
export function listSyncWork(albums: readonly ListedAlbum[], actions: SyncActions): SyncWork {
  const files = albums.flatMap((album) => album.files);
  const listFilesOfAction = (action: SyncAction) =>
    files.filter((file) => actions.get(file.relativePath) === action);
  return {
    copiedFiles: listFilesOfAction("copy"),
    deletedFiles: listFilesOfAction("delete"),
  };
}

/**
 * Returns how much room is missing in a library for the files that a Sync copies there, once the ones it
 * deletes there are gone; 0 when they fit, and when the library's room isn't known.
 */
export function findMissingBytes(
  freeBytes: number | null,
  comingFiles: readonly ListedFile[],
  deletedFiles: readonly ListedFile[],
): number {
  return freeBytes === null
    ? 0
    : Math.max(0, sumSizes(comingFiles) - freeBytes - sumSizes(deletedFiles));
}
