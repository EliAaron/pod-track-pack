import type { Download, DownloadBatchProgress } from "@shared/downloads/download";
import { readDownloadDoneFraction } from "@shared/downloads/download-progress";
import { WorkTimeEstimator } from "../timing/work-time-estimator";

/**
 * The downloads asked for while others were still waiting or running, how far they are together, and
 * when they are expected to end. A finished one stays counted as done and a failed, cancelled, or paused
 * one drops out, so the fraction only grows as they go on, apart from more being asked for (or continued)
 * meanwhile. One asked for while none is going starts a new batch; one of the batch's paused downloads
 * continued then carries the batch on, the time none was going left out.
 */
export class DownloadBatch {
  /** The batch's downloads that are waiting or running. */
  private readonly goingIds = new Set<string>();
  /** The batch's downloads that are paused. */
  private readonly pausedIds = new Set<string>();
  private finishedCount = 0;
  private timeEstimator = new WorkTimeEstimator(0);
  /** How long the batch went on until the last of its downloads was paused. */
  private workedMilliseconds = 0;

  /** Adds a download that is asked for (again), or continued. */
  join(downloadId: string, nowMilliseconds: number): void {
    if (this.goingIds.size === 0) {
      this.begin(this.pausedIds.has(downloadId), nowMilliseconds);
    }
    this.pausedIds.delete(downloadId);
    this.goingIds.add(downloadId);
  }

  /** Notes that a download ended: a finished one counts as done, any other drops out. */
  noteEnded(download: Pick<Download, "id" | "state">): void {
    this.pausedIds.delete(download.id);
    if (!this.goingIds.delete(download.id)) {
      return;
    }
    if (download.state === "finished") {
      this.finishedCount++;
    }
    if (this.goingIds.size === 0) {
      // The batch is over: a download of it that is still paused will start a new one
      this.pausedIds.clear();
    }
  }

  /** Notes that a download was paused: it drops out until it is continued. */
  notePaused(downloadId: string, nowMilliseconds: number): void {
    if (this.goingIds.delete(downloadId)) {
      this.pausedIds.add(downloadId);
      if (this.goingIds.size === 0) {
        const { startedAtMilliseconds } = this.timeEstimator.readTimes(nowMilliseconds);
        this.workedMilliseconds = nowMilliseconds - startedAtMilliseconds;
      }
    }
  }

  /**
   * Returns how far the batch is (0 to 1) with its downloads as they are now, and its times; null while
   * none of it is going.
   */
  readProgress(
    downloads: readonly Download[],
    nowMilliseconds: number,
  ): DownloadBatchProgress | null {
    const doneFraction = this.readDoneFraction(downloads);
    if (doneFraction === null) {
      return null;
    }
    this.timeEstimator.noteProgress(doneFraction, nowMilliseconds);
    return { doneFraction, times: this.timeEstimator.readTimes(nowMilliseconds) };
  }

  /** Begins to count the time: of the batch that was paused as a whole, or of a new one. */
  private begin(isCarriedOn: boolean, nowMilliseconds: number): void {
    if (!isCarriedOn) {
      this.pausedIds.clear();
      this.finishedCount = 0;
      this.workedMilliseconds = 0;
    }
    this.timeEstimator = new WorkTimeEstimator(nowMilliseconds, this.workedMilliseconds);
  }

  private readDoneFraction(downloads: readonly Download[]): number | null {
    const goingDownloads = downloads.filter((download) => this.goingIds.has(download.id));
    if (goingDownloads.length === 0) {
      return null;
    }
    const goingDoneSum = goingDownloads.reduce(
      (sum, download) => sum + (readDownloadDoneFraction(download) ?? 0),
      0,
    );
    return (this.finishedCount + goingDoneSum) / (this.finishedCount + goingDownloads.length);
  }
}
