import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { isDownloadActive, type Download, type DownloadsStatus } from "@shared/downloads/download";
import { Listeners } from "../events/listeners";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import type { DownloadProgress } from "../network/web-requests";
import { DownloadBatch } from "./download-batch";
import type { DownloadTask, DownloadTaskContext } from "./download-task";

/** The shortest time between two reports of the downloads' progress to the listeners. */
const PROGRESS_REPORT_INTERVAL_MILLISECONDS = 250;

/** One download as the queue holds it. */
interface QueueEntry {
  /** What the pages show; replaced, never modified, on every change. */
  download: Download;
  task: DownloadTask;
  /**
   * Stops the task's run; null while no run of it is under way. A cancelled run keeps it until the run
   * has really ended, and holds its place among the running ones until then.
   */
  runStopper: AbortController | null;
}

/** Options of `DownloadQueue`. */
interface DownloadQueueOptions {
  /**
   * A folder for the running downloads' intermediate files, each in a folder of its own. The queue
   * empties it when it is made: nothing in it outlives a run of the app.
   */
  temporaryFolderPath: string;
  /** How many downloads may run at a time; asked whenever one could start. */
  getConcurrentDownloadCount: () => number;
}

/**
 * The downloads of this run of the app: run in the background, a few at a time, in the order they were
 * asked for. Pages follow its status; one download's failure leaves the others going.
 */
export class DownloadQueue {
  private entries: QueueEntry[] = [];
  /** The ends of the runs under way: a cancelled run's too, until it has really ended. */
  private readonly runEnds = new Set<Promise<void>>();
  private readonly statusListeners = new Listeners<DownloadsStatus>();
  private readonly finishedListeners = new Listeners<Download>();
  private readonly batch = new DownloadBatch();
  private progressReportTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: DownloadQueueOptions) {
    removeLeftoverFolder(options.temporaryFolderPath);
  }

  /** Returns every download, in the order they were asked for, and how far those going together are. */
  getStatus(): DownloadsStatus {
    const downloads = this.entries.map((entry) => entry.download);
    return { downloads, batchDoneFraction: this.batch.readDoneFraction(downloads) };
  }

  /** Calls the listener with the status after every change (progress: a few times a second at most). */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  /** Calls the listener with every download that finishes well. */
  readonly subscribeToFinished = this.finishedListeners.subscribe;

  /**
   * Adds downloads to the end of the queue. One whose episode is already waiting or running (in the same
   * form) is left out; an ended download of the same episode gives way to the new one.
   */
  add(tasks: readonly DownloadTask[]): void {
    for (const task of tasks) {
      if (this.hasActiveDownloadOf(task)) {
        continue;
      }
      this.entries = this.entries.filter(
        (entry) => !isOfSameEpisode(entry.task, task) || entry.runStopper !== null,
      );
      const entry = createEntry(task);
      this.batch.join(entry.download.id, this.isAnyDownloadGoing());
      this.entries.push(entry);
    }
    this.reportStatusNow();
    this.startWaitingDownloads();
  }

  /** Cancels a download that is waiting or running. */
  cancel(downloadId: string): void {
    const entry = this.findEntry(downloadId);
    if (entry) {
      this.cancelEntry(entry);
    }
  }

  /**
   * Cancels every waiting and running download, for the app's quit. Ends once the running ones have
   * really ended: the programs they ran are stopped and their unfinished files removed.
   */
  async cancelAll(): Promise<void> {
    for (const entry of this.entries) {
      this.cancelEntry(entry);
    }
    await Promise.all(this.runEnds);
  }

  /** Puts a failed or cancelled download back in the queue, at its own place. */
  retry(downloadId: string): void {
    const entry = this.findEntry(downloadId);
    const hasEndedBadly =
      entry?.download.state === "failed" || entry?.download.state === "cancelled";
    if (!entry || !hasEndedBadly || this.hasActiveDownloadOf(entry.task)) {
      return;
    }
    this.batch.join(entry.download.id, this.isAnyDownloadGoing());
    this.changeDownload(entry, {
      state: "waiting",
      fetchedFraction: null,
      receivedBytes: 0,
      totalBytes: null,
      convertedFraction: null,
      failureReason: null,
    });
    this.startWaitingDownloads();
  }

  /** Drops the finished, failed, and cancelled downloads from the list. */
  clearEnded(): void {
    this.entries = this.entries.filter(
      (entry) => isDownloadActive(entry.download) || entry.runStopper !== null,
    );
    this.reportStatusNow();
  }

  /** Starts waiting downloads, first asked first, while fewer run than may run at a time. */
  private startWaitingDownloads(): void {
    const runningCount = this.entries.filter((entry) => entry.runStopper !== null).length;
    let freePlaceCount = this.options.getConcurrentDownloadCount() - runningCount;
    for (const entry of this.entries) {
      if (freePlaceCount <= 0) {
        break;
      }
      if (entry.download.state === "waiting" && entry.runStopper === null) {
        freePlaceCount--;
        this.followRun(this.run(entry));
      }
    }
  }

  /** Keeps a run's end among those under way until it comes. */
  private followRun(run: Promise<void>): void {
    const runEnd = run
      .catch((error: unknown) => console.error("A download's run ended unexpectedly.", error))
      .finally(() => this.runEnds.delete(runEnd));
    this.runEnds.add(runEnd);
  }

  /** Runs one download to its end, whatever that is, in a temporary folder of its own. */
  private async run(entry: QueueEntry): Promise<void> {
    const runStopper = new AbortController();
    entry.runStopper = runStopper;
    this.changeDownload(entry, { state: "fetching" });
    const temporaryFolderPath = join(this.options.temporaryFolderPath, entry.download.id);
    try {
      await mkdir(temporaryFolderPath, { recursive: true });
      const filePath = await entry.task.run(
        this.createTaskContext(entry, runStopper.signal, temporaryFolderPath),
      );
      this.changeDownload(entry, { state: "finished", fetchedFraction: 1, filePath });
      this.finishedListeners.notify(entry.download);
    } catch (error) {
      this.noteRunFailed(entry, runStopper.signal, error);
    } finally {
      await removeFolderQuietly(temporaryFolderPath);
      entry.runStopper = null;
      this.startWaitingDownloads();
    }
  }

  /** What a run of a task is given; a run that was cancelled no longer changes what the pages show. */
  private createTaskContext(
    entry: QueueEntry,
    signal: AbortSignal,
    temporaryFolderPath: string,
  ): DownloadTaskContext {
    return {
      signal,
      temporaryFolderPath,
      reportFetchProgress: (progress) => {
        if (!signal.aborted) {
          this.noteFetchProgress(entry, progress);
        }
      },
      reportConverting: () => {
        if (!signal.aborted) {
          this.changeDownload(entry, { state: "converting" });
        }
      },
      reportConversionProgress: (convertedFraction) => {
        if (!signal.aborted) {
          this.noteConversionProgress(entry, convertedFraction);
        }
      },
    };
  }

  /** Notes how far fetching is; the fraction never goes back (e.g. where the expected size grows). */
  private noteFetchProgress(entry: QueueEntry, progress: DownloadProgress): void {
    if (entry.download.state !== "fetching") {
      return;
    }
    const { receivedBytes, totalBytes } = progress;
    entry.download = {
      ...entry.download,
      receivedBytes,
      totalBytes,
      fetchedFraction:
        totalBytes === null
          ? null
          : keepGrowing(entry.download.fetchedFraction, receivedBytes / totalBytes),
    };
    this.reportStatusSoon();
  }

  /**
   * Notes how far converting is; it may go on while fetching does (the sound is converted as it arrives),
   * and never goes back (e.g. where converting starts over from the complete file).
   */
  private noteConversionProgress(entry: QueueEntry, convertedFraction: number): void {
    if (entry.download.state !== "fetching" && entry.download.state !== "converting") {
      return;
    }
    entry.download = {
      ...entry.download,
      convertedFraction: keepGrowing(entry.download.convertedFraction, convertedFraction),
    };
    this.reportStatusSoon();
  }

  /**
   * Shows how a run ended that didn't end well: as failed, with the reason. Only a cancel shows as
   * cancelled: a cancelled run was shown so when it was cancelled (and may have been asked again since),
   * so its end changes nothing.
   */
  private noteRunFailed(entry: QueueEntry, signal: AbortSignal, error: unknown): void {
    if (signal.aborted) {
      return;
    }
    if (!(error instanceof PlainFailure)) {
      console.error(`The download of "${entry.download.title}" failed unexpectedly.`, error);
    }
    this.changeDownload(entry, { state: "failed", failureReason: describeFailure(error) });
  }

  private cancelEntry(entry: QueueEntry): void {
    if (isDownloadActive(entry.download)) {
      entry.runStopper?.abort();
      this.changeDownload(entry, { state: "cancelled" });
    }
  }

  private changeDownload(entry: QueueEntry, changes: Partial<Download>): void {
    entry.download = { ...entry.download, ...changes };
    if (!isDownloadActive(entry.download)) {
      this.batch.noteEnded(entry.download);
    }
    this.reportStatusNow();
  }

  /** Reports the status once the interval since the last report is over (for progress). */
  private reportStatusSoon(): void {
    this.progressReportTimer ??= setTimeout(
      () => this.reportStatusNow(),
      PROGRESS_REPORT_INTERVAL_MILLISECONDS,
    );
  }

  private reportStatusNow(): void {
    clearTimeout(this.progressReportTimer);
    this.progressReportTimer = undefined;
    this.statusListeners.notify(this.getStatus());
  }

  private hasActiveDownloadOf(task: DownloadTask): boolean {
    return this.entries.some(
      (entry) => isOfSameEpisode(entry.task, task) && isDownloadActive(entry.download),
    );
  }

  /** True while any download is waiting or running. */
  private isAnyDownloadGoing(): boolean {
    return this.entries.some((entry) => isDownloadActive(entry.download));
  }

  private findEntry(downloadId: string): QueueEntry | undefined {
    return this.entries.find((entry) => entry.download.id === downloadId);
  }
}

function createEntry(task: DownloadTask): QueueEntry {
  return {
    task,
    runStopper: null,
    download: {
      id: randomUUID(),
      form: task.form,
      ...task.subject,
      state: "waiting",
      fetchedFraction: null,
      receivedBytes: 0,
      totalBytes: null,
      convertedFraction: null,
      failureReason: null,
      filePath: null,
    },
  };
}

/** Returns a fraction (at most 1) that is never below the one before it, where there was one. */
function keepGrowing(previousFraction: number | null, fraction: number): number {
  return Math.min(1, Math.max(previousFraction ?? 0, fraction));
}

/** True for two tasks that make the same thing: the same episode in the same form (and video quality). */
function isOfSameEpisode(first: DownloadTask, second: DownloadTask): boolean {
  return (
    first.form === second.form &&
    first.subject.episodeKey === second.subject.episodeKey &&
    first.subject.videoQualityLabel === second.subject.videoQualityLabel
  );
}

/** Removes what an earlier run of the app left in the temporary folder (e.g. closed while downloading). */
function removeLeftoverFolder(folderPath: string): void {
  try {
    rmSync(folderPath, { recursive: true, force: true });
  } catch (error) {
    console.error("Leftover download files could not be removed.", error);
  }
}

/** Removes a download's temporary folder; one that can't be removed now is left for the next start. */
async function removeFolderQuietly(folderPath: string): Promise<void> {
  try {
    await rm(folderPath, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  } catch (error) {
    console.error("A download's temporary files could not be removed.", error);
  }
}
