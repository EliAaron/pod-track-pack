import type { SyncChoices, SyncPlan } from "./sync-plan";

/** IPC channel names for copying files between MP3 libraries. */
export const MP3_LIBRARY_SYNC_CHANNELS = {
  syncLibraries: "mp3-library-sync:sync-libraries",
  transferFiles: "mp3-library-sync:transfer-files",
} as const;

/** A Sync of two MP3 libraries to run. */
export interface LibrarySyncRequest {
  leftLibraryId: string;
  rightLibraryId: string;
  choices: SyncChoices;
  /** What the page showed that it does: nothing else is done, however the libraries changed since. */
  shownPlan: SyncPlan;
}

/** Files of an MP3 library to copy or move to another one by hand. */
export interface FileTransferRequest {
  kind: "copy" | "move";
  sourceLibraryId: string;
  targetLibraryId: string;
  /** The files, by their paths below the source library's folder. */
  relativePaths: string[];
}

/**
 * Copying files between MP3 libraries, available to the renderer. How far it is and what it couldn't do
 * show in the status of the two libraries (`Mp3LibraryStatus.transfer`, `transferFailureReason`). What was
 * done before it stopped stays.
 */
export interface Mp3LibrarySyncApi {
  /** Brings two MP3 libraries in line: first deletes, then copies, what the page showed and is still right. */
  syncLibraries(request: LibrarySyncRequest): Promise<void>;

  /**
   * Copies files to another MP3 library, or moves them there (each is deleted once its copy was checked).
   * One that is there already isn't copied again.
   */
  transferFiles(request: FileTransferRequest): Promise<void>;
}
