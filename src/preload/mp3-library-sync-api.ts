import { ipcRenderer } from "electron";
import {
  MP3_LIBRARY_SYNC_CHANNELS,
  type Mp3LibrarySyncApi,
} from "@shared/mp3-library-sync/mp3-library-sync-ipc";

/** Renderer side of copying files between MP3 libraries: forwards calls to the main process over IPC. */
export const mp3LibrarySyncApi: Mp3LibrarySyncApi = {
  syncLibraries: (request) =>
    ipcRenderer.invoke(MP3_LIBRARY_SYNC_CHANNELS.syncLibraries, request) as Promise<void>,
  transferFiles: (request) =>
    ipcRenderer.invoke(MP3_LIBRARY_SYNC_CHANNELS.transferFiles, request) as Promise<void>,
};
