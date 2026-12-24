import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";
import type { Mp3LibraryAlbum, Mp3LibraryStatus } from "./mp3-library";
import type { FilesToSendSelection } from "./send-when-ready";

/** IPC channel names for the MP3 library feature. */
export const MP3_LIBRARY_CHANNELS = {
  requestStatus: "mp3-library:request-status",
  statusChanged: "mp3-library:status-changed",
  chooseFolder: "mp3-library:choose-folder",
  sendFiles: "mp3-library:send-files",
  setFilesSentWhenReady: "mp3-library:set-files-sent-when-ready",
  deleteWaitingFiles: "mp3-library:delete-waiting-files",
  listAlbums: "mp3-library:list-albums",
  deleteFiles: "mp3-library:delete-files",
  organizeFiles: "mp3-library:organize-files",
} as const;

/** The MP3 library, available to the renderer: its status, sending to it, and what is in it. */
export interface Mp3LibraryApi {
  /** Calls the listener with the MP3 library's status, and again after every change. */
  subscribeToStatus(listener: (status: Mp3LibraryStatus) => void): Unsubscribe;

  /**
   * Lets the user pick the MP3 library's folder in a folder dialog; the app then knows the MP3 library by
   * a small file it puts there. Fails with a plain reason when the picked folder can't be the MP3
   * library's; closing the dialog without picking is no failure.
   */
  chooseFolder(): Promise<Outcome<void>>;

  /**
   * Sends waiting files to the MP3 library now, named by their paths below the waiting folder (all of
   * them when null), in order, until all are sent or one doesn't fit. Nothing is sent while the MP3
   * library isn't connected, or while a sending or an organizing runs. How it goes and how it ended show
   * in the status.
   */
  sendFiles(relativePaths: string[] | null): Promise<void>;

  /**
   * Marks files of the To send list "Send when ready", or takes their marks back. A marked file is sent
   * by itself once it is downloaded and the MP3 library is connected; one whose mark is taken back waits
   * until it is sent by hand (one that is being copied is still sent).
   */
  setFilesSentWhenReady(files: FilesToSendSelection, isSentWhenReady: boolean): Promise<void>;

  /**
   * Moves waiting files to the Recycle Bin without sending them, named by their paths below the waiting
   * folder. Fails with a plain reason when some couldn't be.
   */
  deleteWaitingFiles(relativePaths: string[]): Promise<Outcome<void>>;

  /** Returns what is in the MP3 library's folder, by album; nothing while the MP3 library isn't connected. */
  listAlbums(): Promise<Mp3LibraryAlbum[]>;

  /**
   * Deletes files from the MP3 library, named by their paths below its folder (`Mp3LibraryFile.relativePath`).
   * Fails with a plain reason when some couldn't be deleted.
   */
  deleteFiles(relativePaths: string[]): Promise<Outcome<void>>;

  /**
   * Makes the planned changes of the MP3 library's files (see `Mp3LibraryFile.plannedChanges`), so its
   * folders and file names match the files' tags as the organizing settings say. How far it is shows in the status.
   * Fails with a plain reason when some files couldn't be changed.
   */
  organizeFiles(): Promise<Outcome<void>>;
}
