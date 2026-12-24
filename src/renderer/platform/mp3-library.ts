import type { Outcome } from "@shared/ipc/outcome";
import type { Mp3LibraryAlbum, Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import type { FilesToSendSelection } from "@shared/mp3-library/send-when-ready";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with the MP3 library's status, and again after every change. */
export function subscribeToMp3LibraryStatus(
  listener: (status: Mp3LibraryStatus) => void,
): Unsubscribe {
  return getPreloadApi().mp3Library.subscribeToStatus(listener);
}

/**
 * Lets the user pick the MP3 library's folder in a folder dialog. Fails with the reason the picked folder
 * can't be used, in plain words; picking nothing is no failure.
 */
export function chooseMp3LibraryFolder(): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.chooseFolder();
}

/**
 * Sends waiting files to the MP3 library now, named by their paths below the waiting folder (all of them
 * when null). Nothing is sent while the MP3 library isn't connected, or while a sending or an organizing
 * runs. How it goes and how it ended show in its status.
 */
export function sendFilesToMp3Library(relativePaths: string[] | null): Promise<void> {
  return getPreloadApi().mp3Library.sendFiles(relativePaths);
}

/**
 * Marks files of the To send list as sent automatically (once downloaded and the MP3 library is
 * connected), or takes that back.
 */
export function setFilesSentAutomatically(
  files: FilesToSendSelection,
  isSentAutomatically: boolean,
): Promise<void> {
  return getPreloadApi().mp3Library.setFilesSentWhenReady(files, isSentAutomatically);
}

/**
 * Moves waiting files to the Recycle Bin without sending them, named by their paths below the waiting folder.
 * Fails with the reason some couldn't be, in plain words.
 */
export function deleteWaitingFiles(relativePaths: string[]): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.deleteWaitingFiles(relativePaths);
}

/** Returns what is in the MP3 library's folder, by album; nothing while the MP3 library isn't connected. */
export function listMp3LibraryAlbums(): Promise<Mp3LibraryAlbum[]> {
  return getPreloadApi().mp3Library.listAlbums();
}

/**
 * Deletes files from the MP3 library, named by their paths below its folder. Fails with the reason some
 * couldn't be deleted, in plain words.
 */
export function deleteMp3LibraryFiles(relativePaths: string[]): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.deleteFiles(relativePaths);
}

/**
 * Moves the files that lie outside their album's folder into it. Fails with the reason some couldn't be
 * moved, in plain words.
 */
export function organizeMp3LibraryFiles(): Promise<Outcome<void>> {
  return getPreloadApi().mp3Library.organizeFiles();
}
