import { ipcMain } from "electron";
import { DOWNLOADS_CHANNELS } from "@shared/downloads/downloads-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { DownloadQueue } from "./download-queue";

/** Registers the main-process handlers for the downloads feature. */
export function registerDownloadsIpcHandlers(downloadQueue: DownloadQueue): void {
  registerStatusFollowers(downloadQueue, DOWNLOADS_CHANNELS);
  ipcMain.handle(DOWNLOADS_CHANNELS.cancelDownload, (_event, downloadId: unknown) =>
    downloadQueue.cancel(requireNonEmptyString(downloadId, "downloadId")),
  );
  ipcMain.handle(DOWNLOADS_CHANNELS.retryDownload, (_event, downloadId: unknown) =>
    downloadQueue.retry(requireNonEmptyString(downloadId, "downloadId")),
  );
  ipcMain.handle(DOWNLOADS_CHANNELS.retryHeldDownloads, () => downloadQueue.retryHeld());
  ipcMain.handle(DOWNLOADS_CHANNELS.clearEnded, () => downloadQueue.clearEnded());
}
