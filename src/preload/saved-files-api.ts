import { ipcRenderer } from "electron";
import type { Outcome } from "@shared/ipc/outcome";
import {
  SAVED_FILES_CHANNELS,
  type SavedFile,
  type SavedFilesApi,
} from "@shared/saved-files/saved-files-ipc";
import { FollowedStatusChannel } from "./followed-status-channel";

const filesChannel = new FollowedStatusChannel<SavedFile[]>(SAVED_FILES_CHANNELS);

/** Renderer side of the saved files feature: forwards calls to the main process over IPC. */
export const savedFilesApi: SavedFilesApi = {
  subscribeToFiles: (listener) => filesChannel.subscribe(listener),
  refresh: () => ipcRenderer.invoke(SAVED_FILES_CHANNELS.refresh) as Promise<void>,
  playFile: (fileId) =>
    ipcRenderer.invoke(SAVED_FILES_CHANNELS.playFile, fileId) as Promise<Outcome<void>>,
  removeFromList: (fileIds) =>
    ipcRenderer.invoke(SAVED_FILES_CHANNELS.removeFromList, fileIds) as Promise<void>,
  undoRemoval: () => ipcRenderer.invoke(SAVED_FILES_CHANNELS.undoRemoval) as Promise<void>,
  deleteFiles: (fileIds) =>
    ipcRenderer.invoke(SAVED_FILES_CHANNELS.deleteFiles, fileIds) as Promise<Outcome<void>>,
};
