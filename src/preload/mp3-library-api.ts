import { ipcRenderer } from "electron";
import type { Outcome } from "@shared/ipc/outcome";
import type { Mp3LibraryAlbum, Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { MP3_LIBRARY_CHANNELS, type Mp3LibraryApi } from "@shared/mp3-library/mp3-library-ipc";
import { FollowedStatusChannel } from "./followed-status-channel";

const mp3LibraryStatusChannel = new FollowedStatusChannel<Mp3LibraryStatus>({
  requestStatus: MP3_LIBRARY_CHANNELS.requestStatus,
  statusChanged: MP3_LIBRARY_CHANNELS.statusChanged,
});

/** Renderer side of the MP3 library feature: forwards calls to the main process over IPC. */
export const mp3LibraryApi: Mp3LibraryApi = {
  subscribeToStatus: (listener) => mp3LibraryStatusChannel.subscribe(listener),
  chooseFolder: () =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.chooseFolder) as Promise<Outcome<void>>,
  sendFiles: (relativePaths) =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.sendFiles, relativePaths) as Promise<void>,
  setFilesSentWhenReady: (files, isSentWhenReady) =>
    ipcRenderer.invoke(
      MP3_LIBRARY_CHANNELS.setFilesSentWhenReady,
      files,
      isSentWhenReady,
    ) as Promise<void>,
  deleteWaitingFiles: (relativePaths) =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.deleteWaitingFiles, relativePaths) as Promise<
      Outcome<void>
    >,
  listAlbums: () =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.listAlbums) as Promise<Mp3LibraryAlbum[]>,
  deleteFiles: (relativePaths) =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.deleteFiles, relativePaths) as Promise<Outcome<void>>,
  organizeFiles: () =>
    ipcRenderer.invoke(MP3_LIBRARY_CHANNELS.organizeFiles) as Promise<Outcome<void>>,
};
