import { ipcMain } from "electron";
import { DOWNLOADS_CHANNELS } from "@shared/downloads/downloads-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { DownloadQueue } from "./download-queue";

/** The requests about one download, by their channel's name. */
type DownloadRequestName =
  "pauseDownload" | "continueDownload" | "cancelDownload" | "retryDownload";

/** Registers the main-process handlers for the downloads feature. */
export function registerDownloadsIpcHandlers(downloadQueue: DownloadQueue): void {
  registerStatusFollowers(downloadQueue, DOWNLOADS_CHANNELS);
  handleForDownload("pauseDownload", (downloadId) => downloadQueue.pause(downloadId));
  handleForDownload("continueDownload", (downloadId) => downloadQueue.continue(downloadId));
  handleForDownload("cancelDownload", (downloadId) => downloadQueue.cancel(downloadId));
  handleForDownload("retryDownload", (downloadId) => downloadQueue.retry(downloadId));
  ipcMain.handle(DOWNLOADS_CHANNELS.pauseAll, () => downloadQueue.pauseAll());
  ipcMain.handle(DOWNLOADS_CHANNELS.continueAll, () => downloadQueue.continueAll());
  ipcMain.handle(DOWNLOADS_CHANNELS.retryHeldDownloads, () => downloadQueue.retryHeld());
  ipcMain.handle(DOWNLOADS_CHANNELS.clearEnded, () => downloadQueue.clearEnded());
}

/** Handles a request about one download, given by its id. */
function handleForDownload(
  requestName: DownloadRequestName,
  handle: (downloadId: string) => void,
): void {
  ipcMain.handle(DOWNLOADS_CHANNELS[requestName], (_event, downloadId: unknown) =>
    handle(requireNonEmptyString(downloadId, "downloadId")),
  );
}
