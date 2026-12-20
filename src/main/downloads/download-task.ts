import type { Download, DownloadForm } from "@shared/downloads/download";
import type { DownloadProgress } from "../network/web-requests";

/** What a running download task is given to work with. */
export interface DownloadTaskContext {
  /** Aborted when the download is cancelled; the task then fails with `StoppedOnRequest`. */
  signal: AbortSignal;
  /** An existing, empty folder for the task's intermediate files; removed when the task ends. */
  temporaryFolderPath: string;
  /** Tells how far fetching is. */
  reportFetchProgress: (progress: DownloadProgress) => void;
  /** Tells that fetching is over and the file is being converted and tagged. */
  reportConverting: () => void;
  /** Tells how far converting is (0 to 1), where the task can tell. */
  reportConversionProgress: (convertedFraction: number) => void;
}

/**
 * One thing the download queue runs: what the pages show of it, and the work itself. The queue runs a
 * few at a time, and runs a task again when the user asks to retry.
 */
export interface DownloadTask {
  form: DownloadForm;
  /** What the pages show of the download. */
  subject: Pick<Download, "episodeKey" | "channelId" | "title" | "albumName" | "videoQualityLabel">;
  /**
   * Does the download and returns the finished file's path. Fails with a `PlainFailure` whose reason the
   * user can read, or with `StoppedOnRequest` when the signal stopped it.
   */
  run(context: DownloadTaskContext): Promise<string>;
}
