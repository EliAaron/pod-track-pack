import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";
import type { SavedFile } from "@shared/saved-files/saved-files-ipc";
import { getPreloadApi } from "./preload-api-access";

/**
 * Calls the listener with the saved files that are where they were saved, the latest first, and again
 * after every change.
 */
export function subscribeToSavedFiles(listener: (files: SavedFile[]) => void): Unsubscribe {
  return getPreloadApi().savedFiles.subscribeToFiles(listener);
}

/** Looks again which of the saved files are still where they were saved. */
export function refreshSavedFiles(): Promise<void> {
  return getPreloadApi().savedFiles.refresh();
}

/** Opens a saved file in the program Windows opens its kind with. */
export function playSavedFile(fileId: string): Promise<Outcome<void>> {
  return getPreloadApi().savedFiles.playFile(fileId);
}

/** Takes saved files off the list; the files themselves stay. */
export function removeSavedFilesFromList(fileIds: string[]): Promise<void> {
  return getPreloadApi().savedFiles.removeFromList(fileIds);
}

/** Puts the saved files taken off the list last back on it. */
export function undoSavedFilesRemoval(): Promise<void> {
  return getPreloadApi().savedFiles.undoRemoval();
}

/** Moves saved files to the Recycle Bin. Fails with the reason some couldn't be, in plain words. */
export function deleteSavedFiles(fileIds: string[]): Promise<Outcome<void>> {
  return getPreloadApi().savedFiles.deleteFiles(fileIds);
}
