import type { DownloadForm } from "@shared/downloads/download";
import type { Outcome } from "@shared/ipc/outcome";
import type { Unsubscribe } from "@shared/ipc/subscription";

/** The forms of a download that is saved for itself, not sent to the MP3 library. */
export const SAVED_FILE_FORMS = [
  "mp3File",
  "originalAudio",
  "video",
  "linkedFile",
] as const satisfies readonly DownloadForm[];

/** What a saved file is. */
export type SavedFileForm = (typeof SAVED_FILE_FORMS)[number];

/** A file the app downloaded and saved for itself, not for the MP3 library. */
export interface SavedFile {
  id: string;
  /** Its title; the name of a linked file. */
  title: string;
  /** The page it was downloaded from, or a linked file's link; null where that isn't known. */
  pageUrl: string | null;
  form: SavedFileForm;
  /** Its format, or a video's quality, e.g. "MP3", "Opus, 135 kbps", "720p"; empty where it isn't known. */
  formatLabel: string;
  /** Its full path on the computer. */
  filePath: string;
  sizeBytes: number;
  /** When it was saved (ISO time). */
  savedAt: string;
}

/** IPC channel names of the saved files feature. */
export const SAVED_FILES_CHANNELS = {
  requestStatus: "saved-files:request-status",
  statusChanged: "saved-files:status-changed",
  refresh: "saved-files:refresh",
  openFile: "saved-files:open-file",
  removeFromList: "saved-files:remove-from-list",
  undoRemoval: "saved-files:undo-removal",
  deleteFiles: "saved-files:delete-files",
} as const;

/** API of the saved files feature, exposed to the renderer by the preload script. */
export interface SavedFilesApi {
  /**
   * Calls the listener with the saved files that are where they were saved, the latest first, and again
   * after every change.
   */
  subscribeToFiles(listener: (files: SavedFile[]) => void): Unsubscribe;

  /** Looks again which files are still where they were saved. */
  refresh(): Promise<void>;

  /** Opens a file in the program Windows opens its kind with. Fails with a plain reason. */
  openFile(fileId: string): Promise<Outcome<void>>;

  /** Takes files off the list; the files themselves stay. */
  removeFromList(fileIds: string[]): Promise<void>;

  /** Puts the files taken off the list last back on it. */
  undoRemoval(): Promise<void>;

  /** Moves files to the Recycle Bin. Fails with a plain reason when some couldn't be. */
  deleteFiles(fileIds: string[]): Promise<Outcome<void>>;
}
