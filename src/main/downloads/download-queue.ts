import { randomUUID } from "node:crypto";
import {
  isDownloadActive,
  isDownloadPausable,
  isDownloadUnfinished,
  type Download,
  type DownloadsStatus,
} from "@shared/downloads/download";
import { Listeners } from "../events/listeners";
import { describeFailure, PlainFailure } from "../failures/plain-failure";
import { RefusedForNowFailure } from "../failures/refused-for-now-failure";
import type { DownloadProgress } from "../network/web-file-downloads";
import { RepeatingTimer } from "../timing/repeating-timer";
import { DownloadBatch } from "./download-batch";
import { DownloadFolders } from "./download-folders";
import {
  beginEntryRun,
  changeEntry,
  createQueueEntry,
  describeUnfinished,
  interruptEntry,
  noteEntryConversionProgress,
  noteEntryFetchProgress,
  resetEntry,
  restoreQueueEntry,
  type QueueEntry,
} from "./download-queue-entry";
import type { DownloadRequest } from "./download-request";
import { DownloadSpeedMeter } from "./download-speed-meter";
import type { DownloadTask, DownloadTaskContext } from "./download-task";
import { HeldDownloadRetries } from "./held-download-retries";
import type { UnfinishedDownload } from "./unfinished-download-store";

/** The shortest time between two reports of the downloads' progress to the listeners. */
const PROGRESS_REPORT_INTERVAL_MILLISECONDS = 250;

/** How often the status is reported while downloads go on, so their times move on. */
const STATUS_REFRESH_INTERVAL_MILLISECONDS = 1000;

/** Options of `DownloadQueue`. */
interface DownloadQueueOptions {
  /** A folder for the unfinished downloads' files, each download's in a folder of its own. */
  temporaryFolderPath: string;
  /** Keeps the unfinished downloads between the app's runs. */
  unfinishedDownloadStore: {
    load(): UnfinishedDownload[];
    save(downloads: readonly UnfinishedDownload[]): void;
  };
  /** Creates what does a request. */
  createTask: (request: DownloadRequest) => DownloadTask;
  /** How many downloads may run at a time; asked whenever one could start. */
  getConcurrentDownloadCount: () => number;
  /** Called with how many bytes arrived, whichever download they are of. */
  onBytesArrived: (byteCount: number) => void;
}

/**
 * The downloads: run in the background, a few at a time, in the order they were asked for. Pages follow
 * its status; one download's failure leaves the others going. A download can be paused and continued,
 * keeping what arrived of it; the unfinished ones carry on in the app's next run, but for the paused,
 * which stay paused. A download its source refused for now is held, and tried again by itself later.
 */
export class DownloadQueue {
  private entries: QueueEntry[];
  private readonly folders: DownloadFolders;
  /** The ends of the runs under way: a stopped run's too, until it has really ended. */
  private readonly runEnds = new Set<Promise<void>>();
  private readonly statusListeners = new Listeners<DownloadsStatus>();
  private readonly finishedListeners = new Listeners<Download>();
  private readonly batch = new DownloadBatch();
  private readonly speedMeter = new DownloadSpeedMeter();
  private readonly heldRetries = new HeldDownloadRetries((downloadId) => this.retry(downloadId));
  private readonly statusRefresher = new RepeatingTimer(STATUS_REFRESH_INTERVAL_MILLISECONDS, () =>
    this.reportStatusNow(),
  );
  private progressReportTimer: ReturnType<typeof setTimeout> | undefined;
  /** False before the app has started and once it quits: no download is started then. */
  private isRunning = false;

  constructor(private readonly options: DownloadQueueOptions) {
    this.folders = new DownloadFolders(options.temporaryFolderPath);
    this.entries = options.unfinishedDownloadStore
      .load()
      .map((unfinished) => restoreQueueEntry(unfinished, options.createTask(unfinished.request)));
    this.folders.removeAllExcept(new Set(this.entries.map((entry) => entry.folderName)));
  }

  /** Starts running downloads: first those the run before this one left unfinished. */
  start(): void {
    this.isRunning = true;
    for (const entry of this.entries.filter(({ download }) => isDownloadActive(download))) {
      this.batch.join(entry.download.id, Date.now());
    }
    this.startWaitingDownloads();
  }

  /**
   * Stops the running downloads for the app's quit, keeping what arrived of them for the next run. Ends
   * once they have really ended: the programs they ran are stopped.
   */
  async stop(): Promise<void> {
    this.isRunning = false;
    this.statusRefresher.stop();
    this.saveUnfinished();
    for (const entry of this.entries) {
      entry.runStopper?.abort();
    }
    await Promise.all(this.runEnds);
  }

  /**
   * Returns every download, in the order they were asked for, and how far those going together are. Each
   * call moves the estimates of their ends on.
   */
  getStatus(): DownloadsStatus {
    const nowMilliseconds = Date.now();
    const downloads = this.entries.map((entry) => this.readDownloadNow(entry, nowMilliseconds));
    return { downloads, batch: this.batch.readProgress(downloads, nowMilliseconds) };
  }

  /**
   * Calls the listener with the status after every change (progress: a few times a second at most), and
   * every second while downloads go on.
   */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  /** Calls the listener with every download that finishes well. */
  readonly subscribeToFinished = this.finishedListeners.subscribe;

  /**
   * Adds downloads to the end of the queue. One whose episode is already waiting or running (in the same
   * form) is left out; a paused or held one carries on as asked for now; an ended one gives way.
   */
  add(requests: readonly DownloadRequest[]): void {
    for (const request of requests) {
      const task = this.options.createTask(request);
      const unfinishedEntry = this.entries.find(
        (entry) => isOfSameEpisode(entry.task, task) && isDownloadUnfinished(entry.download),
      );
      if (!unfinishedEntry) {
        this.addEntry(createQueueEntry(request, task));
      } else if (!isDownloadActive(unfinishedEntry.download)) {
        Object.assign(unfinishedEntry, { request, task });
        changeEntry(unfinishedEntry, task.subject);
        this.putInLine(unfinishedEntry);
      }
    }
    this.noteQueueChanged();
  }

  /** Pauses a download that is waiting, running, or held; what arrived of it is kept. */
  pause(downloadId: string): void {
    this.changeEntries((entry) => entry.download.id === downloadId && this.pauseEntry(entry));
  }

  /** Pauses every download that is waiting, running, or held. */
  pauseAll(): void {
    this.changeEntries((entry) => this.pauseEntry(entry));
  }

  /** Lets a paused download carry on, at its own place in the queue. */
  continue(downloadId: string): void {
    this.changeEntries((entry) => entry.download.id === downloadId && this.continueEntry(entry));
  }

  /** Lets every paused download carry on. */
  continueAll(): void {
    this.changeEntries((entry) => this.continueEntry(entry));
  }

  /** Cancels a download that is waiting, running, paused, or held. */
  cancel(downloadId: string): void {
    this.changeEntries((entry) => entry.download.id === downloadId && this.cancelEntry(entry));
  }

  /** Puts a failed, cancelled, or held download back in the queue, at its own place. */
  retry(downloadId: string): void {
    this.changeEntries((entry) => entry.download.id === downloadId && this.retryEntry(entry));
  }

  /** Tries every held download again now, without waiting for its time. */
  retryHeld(): void {
    this.changeEntries((entry) => entry.download.state === "held" && this.retryEntry(entry));
  }

  /** Drops the finished, failed, and cancelled downloads from the list. */
  clearEnded(): void {
    this.entries = this.entries.filter(
      (entry) => isDownloadUnfinished(entry.download) || entry.runStopper !== null,
    );
    this.reportStatusNow();
  }

  /** Returns a download as it is now: a running one with its expected end and its speed. */
  private readDownloadNow(entry: QueueEntry, nowMilliseconds: number): Download {
    const { download, timeEstimator } = entry;
    if (timeEstimator === null || !isDownloadActive(download)) {
      return download;
    }
    timeEstimator.noteProgress(download, nowMilliseconds);
    return {
      ...download,
      times: timeEstimator.readTimes(nowMilliseconds),
      fetchSpeedBytesPerSecond:
        download.state === "fetching"
          ? this.speedMeter.readSpeed(download.id, nowMilliseconds)
          : null,
    };
  }

  /** Makes a change to every entry it applies to, then goes on with the queue as it is after it. */
  private changeEntries(change: (entry: QueueEntry) => unknown): void {
    this.entries.forEach(change);
    this.noteQueueChanged();
  }

  /** Adds an entry to the end of the queue, in place of the ended downloads of its episode. */
  private addEntry(entry: QueueEntry): void {
    this.entries = this.entries.filter(
      (other) => !isOfSameEpisode(other.task, entry.task) || other.runStopper !== null,
    );
    this.entries.push(entry);
    this.batch.join(entry.download.id, Date.now());
  }

  private pauseEntry(entry: QueueEntry): void {
    if (isDownloadPausable(entry.download)) {
      this.heldRetries.forget(entry.download.id);
      interruptEntry(entry, { state: "paused" });
      this.speedMeter.forget(entry.download.id);
      this.batch.notePaused(entry.download.id, Date.now());
    }
  }

  private continueEntry(entry: QueueEntry): void {
    if (entry.download.state === "paused") {
      this.putInLine(entry);
    }
  }

  private retryEntry(entry: QueueEntry): void {
    const { state } = entry.download;
    if (state === "held") {
      this.putInLine(entry);
    } else if ((state === "failed" || state === "cancelled") && !this.hasUnfinishedLike(entry)) {
      resetEntry(entry);
      this.putInLine(entry);
    }
  }

  private cancelEntry(entry: QueueEntry): void {
    if (isDownloadUnfinished(entry.download)) {
      entry.runStopper?.abort();
      this.endEntry(entry, {
        state: "cancelled",
        failureReason: null,
        retryAtMilliseconds: null,
      });
    }
  }

  /** Lets a download wait for its turn, as far as it is. */
  private putInLine(entry: QueueEntry): void {
    this.heldRetries.stopWaiting(entry.download.id);
    changeEntry(entry, {
      state: "waiting",
      endedAtMilliseconds: null,
      failureReason: null,
      retryAtMilliseconds: null,
    });
    this.batch.join(entry.download.id, Date.now());
  }

  /** Shows that a download ended, the way it did, and gives up what arrived of it. */
  private endEntry(entry: QueueEntry, changes: Partial<Download>): void {
    this.heldRetries.forget(entry.download.id);
    this.speedMeter.forget(entry.download.id);
    changeEntry(entry, {
      ...changes,
      fetchSpeedBytesPerSecond: null,
      endedAtMilliseconds: Date.now(),
    });
    this.batch.noteEnded(entry.download);
    this.giveUpArrived(entry);
  }

  /** Gives up what arrived of a download: another run of it would start anew, in another folder. */
  private giveUpArrived(entry: QueueEntry): void {
    const { folderName } = entry;
    entry.folderName = randomUUID();
    if (entry.runStopper === null) {
      // A run under way still writes there: it removes the folder itself as it ends
      void this.folders.remove(folderName);
    }
  }

  /** Saves the queue as it is after a change, starts the downloads whose turn came, and tells the pages. */
  private noteQueueChanged(): void {
    this.saveUnfinished();
    this.startWaitingDownloads();
    this.reportStatusNow();
  }

  private saveUnfinished(): void {
    const nowMilliseconds = Date.now();
    this.options.unfinishedDownloadStore.save(
      this.entries
        .filter((entry) => isDownloadUnfinished(entry.download))
        .map((entry) => describeUnfinished(entry, nowMilliseconds)),
    );
  }

  /** Starts waiting downloads, first asked first, while fewer run than may run at a time. */
  private startWaitingDownloads(): void {
    if (!this.isRunning) {
      return;
    }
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

  /** Runs one download to its end, whatever that is, in its folder. */
  private async run(entry: QueueEntry): Promise<void> {
    const runStopper = new AbortController();
    const { folderName } = entry;
    beginEntryRun(entry, runStopper);
    try {
      const temporaryFolderPath = await this.folders.open(folderName);
      const filePath = await entry.task.run(
        this.createTaskContext(entry, runStopper.signal, temporaryFolderPath),
      );
      this.endEntry(entry, { state: "finished", fetchedFraction: 1, filePath });
      this.finishedListeners.notify(entry.download);
    } catch (error) {
      this.noteRunFailed(entry, runStopper.signal, error);
    } finally {
      if (entry.folderName !== folderName) {
        await this.folders.remove(folderName);
      }
      entry.runStopper = null;
      entry.timeEstimator = null;
      this.noteQueueChanged();
    }
  }

  /** What a run of a task is given; a run that was stopped no longer changes what the pages show. */
  private createTaskContext(
    entry: QueueEntry,
    signal: AbortSignal,
    temporaryFolderPath: string,
  ): DownloadTaskContext {
    const reportUnlessStopped =
      <TArguments extends unknown[]>(report: (...reported: TArguments) => void) =>
      (...reported: TArguments) => {
        if (!signal.aborted) {
          report(...reported);
        }
      };
    return {
      signal,
      temporaryFolderPath,
      reportFetchProgress: reportUnlessStopped((progress: DownloadProgress) =>
        this.noteFetchProgress(entry, progress),
      ),
      reportConverting: reportUnlessStopped(() => {
        changeEntry(entry, { state: "converting" });
        this.speedMeter.forget(entry.download.id);
        this.reportStatusNow();
      }),
      reportConversionProgress: reportUnlessStopped((convertedFraction: number) => {
        noteEntryConversionProgress(entry, convertedFraction);
        this.reportStatusSoon();
      }),
    };
  }

  private noteFetchProgress(entry: QueueEntry, progress: DownloadProgress): void {
    if (entry.download.state !== "fetching") {
      return;
    }
    this.options.onBytesArrived(
      this.speedMeter.noteReceived(entry.download.id, progress.receivedBytes, Date.now()),
    );
    noteEntryFetchProgress(entry, progress);
    this.reportStatusSoon();
  }

  /**
   * Shows how a run ended that didn't end well: as held where its source refused it for now, otherwise as
   * failed, with the reason. A run that was stopped (paused, cancelled, or for the app's quit) was shown
   * so when it was stopped, and may have been asked again since, so its end changes nothing.
   */
  private noteRunFailed(entry: QueueEntry, signal: AbortSignal, error: unknown): void {
    if (signal.aborted) {
      return;
    }
    if (error instanceof RefusedForNowFailure && this.tryHolding(entry, error)) {
      return;
    }
    if (!(error instanceof PlainFailure)) {
      console.error(`The download of "${entry.download.title}" failed unexpectedly.`, error);
    }
    this.endEntry(entry, { state: "failed", failureReason: describeFailure(error) });
  }

  /**
   * Holds a download its source refused for now, to be tried again by itself later. Returns false where
   * it was held for long enough already.
   */
  private tryHolding(entry: QueueEntry, failure: RefusedForNowFailure): boolean {
    const retryAtMilliseconds = this.heldRetries.hold(entry.download.id, Date.now());
    if (retryAtMilliseconds === null) {
      return false;
    }
    interruptEntry(entry, { state: "held", failureReason: failure.message, retryAtMilliseconds });
    this.speedMeter.forget(entry.download.id);
    this.batch.noteEnded(entry.download);
    return true;
  }

  /** Reports the status once the interval since the last report is over (for progress). */
  private reportStatusSoon(): void {
    this.progressReportTimer ??= setTimeout(
      () => this.reportStatusNow(),
      PROGRESS_REPORT_INTERVAL_MILLISECONDS,
    );
  }

  /** Reports the status now, and keeps it reported every second while downloads go on. */
  private reportStatusNow(): void {
    clearTimeout(this.progressReportTimer);
    this.progressReportTimer = undefined;
    if (this.isRunning && this.entries.some((entry) => isDownloadActive(entry.download))) {
      this.statusRefresher.start();
    } else {
      this.statusRefresher.stop();
    }
    this.statusListeners.notify(this.getStatus());
  }

  /** True while another download of the same episode, in the same form, hasn't ended. */
  private hasUnfinishedLike(entry: QueueEntry): boolean {
    return this.entries.some(
      (other) =>
        other !== entry &&
        isOfSameEpisode(other.task, entry.task) &&
        isDownloadUnfinished(other.download),
    );
  }
}

/** True for two tasks that make the same thing: the same episode in the same form (and video quality). */
function isOfSameEpisode(first: DownloadTask, second: DownloadTask): boolean {
  return (
    first.form === second.form &&
    first.subject.episodeKey === second.subject.episodeKey &&
    first.subject.qualityLabel === second.subject.qualityLabel
  );
}
