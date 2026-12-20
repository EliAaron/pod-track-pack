import type { DownloadsStatus } from "@shared/downloads/download";
import type { Unsubscribe } from "@shared/ipc/subscription";

/** IPC channel names of the downloads feature. */
export const DOWNLOADS_CHANNELS = {
  requestStatus: "downloads:request-status",
  statusChanged: "downloads:status-changed",
  cancelDownload: "downloads:cancel-download",
  retryDownload: "downloads:retry-download",
  clearEnded: "downloads:clear-ended",
} as const;

/** API of the downloads feature, exposed to the renderer by the preload script. */
export interface DownloadsApi {
  /** Calls the listener with the downloads, and again after every change. */
  subscribeToStatus(listener: (status: DownloadsStatus) => void): Unsubscribe;

  /** Cancels a download that is waiting or in progress. */
  cancelDownload(downloadId: string): Promise<void>;

  /** Runs a failed or cancelled download again. */
  retryDownload(downloadId: string): Promise<void>;

  /** Takes the finished, failed, and cancelled downloads off the list. */
  clearEnded(): Promise<void>;
}
