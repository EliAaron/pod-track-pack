import type { DownloadsStatus } from "@shared/downloads/download";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with the downloads, and again after every change. */
export function subscribeToDownloadsStatus(
  listener: (status: DownloadsStatus) => void,
): Unsubscribe {
  return getPreloadApi().downloads.subscribeToStatus(listener);
}

/** Cancels a download that is waiting, in progress, or held. */
export function cancelDownload(downloadId: string): Promise<void> {
  return getPreloadApi().downloads.cancelDownload(downloadId);
}

/** Runs a failed, cancelled, or held download again. */
export function retryDownload(downloadId: string): Promise<void> {
  return getPreloadApi().downloads.retryDownload(downloadId);
}

/** Runs every held download again now, without waiting for its time. */
export function retryHeldDownloads(): Promise<void> {
  return getPreloadApi().downloads.retryHeldDownloads();
}

/** Takes the finished, failed, and cancelled downloads off the list. */
export function clearEndedDownloads(): Promise<void> {
  return getPreloadApi().downloads.clearEnded();
}
