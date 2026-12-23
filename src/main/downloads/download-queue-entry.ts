import { randomUUID } from "node:crypto";
import { isDownloadActive, type Download } from "@shared/downloads/download";
import type { DownloadProgress } from "../network/web-file-downloads";
import type { DownloadRequest } from "./download-request";
import type { DownloadTask } from "./download-task";
import { DownloadTimeEstimator } from "./download-time-estimator";
import type { UnfinishedDownload } from "./unfinished-download-store";

/**
 * How much of what an earlier run had fetched a run's first report must reach to count as carrying on;
 * one well below it tells that the fetch started over.
 */
const CARRIED_ON_SHARE = 0.5;

/** The parts of a download that say how it goes, while nothing of it was done. */
const NOT_BEGUN = {
  state: "waiting",
  fetchedFraction: null,
  receivedBytes: 0,
  totalBytes: null,
  convertedFraction: null,
  fetchSpeedBytesPerSecond: null,
  times: null,
  endedAtMilliseconds: null,
  failureReason: null,
  retryAtMilliseconds: null,
  filePath: null,
} satisfies Partial<Download>;

/** One download as the queue holds it. */
export interface QueueEntry {
  /** What the pages show; replaced, never modified, on every change. */
  download: Download;
  /** What was asked for: kept in a file while the download is unfinished. */
  request: DownloadRequest;
  /** What does the request. */
  task: DownloadTask;
  /** The name of the folder that holds what arrived of it; another one once that was given up. */
  folderName: string;
  /** How long its earlier runs took together, where it carries on from them. */
  earlierWorkMilliseconds: number;
  /**
   * Stops the task's run; null while no run of it is under way. A stopped run keeps it until the run has
   * really ended, and holds its place among the running ones until then.
   */
  runStopper: AbortController | null;
  /** Estimates when its run ends; null while no run of it is under way. */
  timeEstimator: DownloadTimeEstimator | null;
  /** True once its run told how far fetching is. */
  hasRunToldFetch: boolean;
  /** How far converting was shown when its run began: a run converts from the beginning again. */
  convertedFractionBeforeRun: number;
}

/** Creates the entry of a download that is asked for. */
export function createQueueEntry(request: DownloadRequest, task: DownloadTask): QueueEntry {
  return {
    request,
    task,
    folderName: randomUUID(),
    earlierWorkMilliseconds: 0,
    runStopper: null,
    timeEstimator: null,
    hasRunToldFetch: false,
    convertedFractionBeforeRun: 0,
    download: { id: randomUUID(), form: task.form, ...task.subject, ...NOT_BEGUN },
  };
}

/** Creates the entry of a download that an earlier run of the app left unfinished, as far as it was. */
export function restoreQueueEntry(unfinished: UnfinishedDownload, task: DownloadTask): QueueEntry {
  const entry = createQueueEntry(unfinished.request, task);
  return {
    ...entry,
    folderName: unfinished.folderName,
    earlierWorkMilliseconds: unfinished.workedMilliseconds,
    download: {
      ...entry.download,
      id: unfinished.id,
      ...unfinished.progress,
      state: unfinished.isPaused ? "paused" : "waiting",
    },
  };
}

/** Describes an unfinished download as it is kept between the app's runs. */
export function describeUnfinished(entry: QueueEntry, nowMilliseconds: number): UnfinishedDownload {
  const { download } = entry;
  return {
    id: download.id,
    request: entry.request,
    folderName: entry.folderName,
    isPaused: download.state === "paused",
    workedMilliseconds: readWorkedMilliseconds(entry, nowMilliseconds),
    progress: {
      fetchedFraction: readFetchedFraction(download),
      receivedBytes: download.receivedBytes,
      totalBytes: download.totalBytes,
      convertedFraction: download.convertedFraction,
    },
  };
}

/** Changes what the pages show of a download. */
export function changeEntry(entry: QueueEntry, changes: Partial<Download>): void {
  entry.download = { ...entry.download, ...changes };
}

/** Puts an ended download back to its beginning: its next run starts anew, in a folder of its own. */
export function resetEntry(entry: QueueEntry): void {
  entry.earlierWorkMilliseconds = 0;
  changeEntry(entry, NOT_BEGUN);
}

/** Shows a download as fetching from now, its earlier runs counted in its time. */
export function beginEntryRun(entry: QueueEntry, runStopper: AbortController): void {
  const nowMilliseconds = Date.now();
  entry.runStopper = runStopper;
  entry.hasRunToldFetch = false;
  entry.convertedFractionBeforeRun = entry.download.convertedFraction ?? 0;
  entry.timeEstimator = new DownloadTimeEstimator(nowMilliseconds, entry.earlierWorkMilliseconds);
  changeEntry(entry, {
    state: "fetching",
    times: {
      startedAtMilliseconds: nowMilliseconds - entry.earlierWorkMilliseconds,
      expectedEndAtMilliseconds: null,
    },
  });
}

/**
 * Stops a download's run, where one is under way, and shows the download as it then stands (paused or
 * held), as far as it was: its next run carries on from there.
 */
export function interruptEntry(
  entry: QueueEntry,
  changes: Pick<Download, "state"> & Partial<Download>,
): void {
  entry.earlierWorkMilliseconds = readWorkedMilliseconds(entry, Date.now());
  entry.runStopper?.abort();
  entry.timeEstimator = null;
  changeEntry(entry, {
    fetchedFraction: readFetchedFraction(entry.download),
    fetchSpeedBytesPerSecond: null,
    times: null,
    failureReason: null,
    retryAtMilliseconds: null,
    ...changes,
  });
}

/**
 * Notes how far a run's fetching is. The fraction never goes back within a run (e.g. where the expected
 * size grows); a run that fetches from the beginning again, unlike the one before it, starts it over.
 */
export function noteEntryFetchProgress(
  entry: QueueEntry,
  { receivedBytes, totalBytes }: DownloadProgress,
): void {
  const { fetchedFraction: earlierFraction, convertedFraction } = entry.download;
  const fraction = totalBytes === null ? null : receivedBytes / totalBytes;
  const isStartedOver =
    !entry.hasRunToldFetch && (fraction ?? 0) < (earlierFraction ?? 0) * CARRIED_ON_SHARE;
  entry.hasRunToldFetch = true;
  if (isStartedOver) {
    entry.convertedFractionBeforeRun = 0;
  }
  changeEntry(entry, {
    receivedBytes,
    totalBytes,
    fetchedFraction:
      fraction === null ? null : keepGrowing(isStartedOver ? null : earlierFraction, fraction),
    convertedFraction: isStartedOver ? null : convertedFraction,
  });
}

/**
 * Notes how far a run's converting is. A run that carries on converts from the beginning again: that
 * fills what an earlier run left of the bar, so the bar neither goes back nor stands still meanwhile.
 */
export function noteEntryConversionProgress(entry: QueueEntry, runFraction: number): void {
  const { convertedFractionBeforeRun } = entry;
  const convertedFraction =
    convertedFractionBeforeRun + (1 - convertedFractionBeforeRun) * runFraction;
  changeEntry(entry, {
    convertedFraction: keepGrowing(entry.download.convertedFraction, convertedFraction),
  });
}

/** Returns how long a download was worked on so far, all its runs together. */
function readWorkedMilliseconds(entry: QueueEntry, nowMilliseconds: number): number {
  const { times } = entry.download;
  return isDownloadActive(entry.download) && times !== null
    ? Math.max(0, nowMilliseconds - times.startedAtMilliseconds)
    : entry.earlierWorkMilliseconds;
}

/** Returns how much of a download is fetched: all of it, once it is being converted. */
function readFetchedFraction(download: Download): number | null {
  return download.state === "converting" ? 1 : download.fetchedFraction;
}

/** Returns a fraction (at most 1) that is never below the one before it, where there was one. */
function keepGrowing(previousFraction: number | null, fraction: number): number {
  return Math.min(1, Math.max(previousFraction ?? 0, fraction));
}
