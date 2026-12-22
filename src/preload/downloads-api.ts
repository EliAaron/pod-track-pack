import { ipcRenderer } from "electron";
import type { DownloadsStatus } from "@shared/downloads/download";
import { DOWNLOADS_CHANNELS, type DownloadsApi } from "@shared/downloads/downloads-ipc";
import { FollowedStatusChannel } from "./followed-status-channel";

const statusChannel = new FollowedStatusChannel<DownloadsStatus>(DOWNLOADS_CHANNELS);

/** Renderer side of the downloads feature: forwards calls to the main process over IPC. */
export const downloadsApi: DownloadsApi = {
  subscribeToStatus: (listener) => statusChannel.subscribe(listener),
  cancelDownload: (downloadId) =>
    ipcRenderer.invoke(DOWNLOADS_CHANNELS.cancelDownload, downloadId) as Promise<void>,
  retryDownload: (downloadId) =>
    ipcRenderer.invoke(DOWNLOADS_CHANNELS.retryDownload, downloadId) as Promise<void>,
  retryHeldDownloads: () =>
    ipcRenderer.invoke(DOWNLOADS_CHANNELS.retryHeldDownloads) as Promise<void>,
  clearEnded: () => ipcRenderer.invoke(DOWNLOADS_CHANNELS.clearEnded) as Promise<void>,
};
