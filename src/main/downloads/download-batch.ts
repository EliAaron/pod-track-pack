import type { Download, DownloadBatchProgress } from "@shared/downloads/download";
import { readDownloadDoneFraction } from "@shared/downloads/download-progress";
import { WorkTimeEstimator } from "../timing/work-time-estimator";

/**
 * The downloads asked for while others were still waiting or running, how far they are together, and
 * when they are expected to end. A finished one stays counted as done and a failed or cancelled one drops
 * out, so the fraction only grows as they go on, apart from more being asked for meanwhile. One asked for
 * while none is going starts a new batch.
 */
export class DownloadBatch {
  /** The batch's downloads that are waiting or running. */
  private readonly goingIds = new Set<string>();
  private finishedCount = 0;
  private timeEstimator = new WorkTimeEstimator(0);

  /**
   * Adds a download that is asked for (or again).
   *
   * @param isAnyGoing Whether any other download is waiting or running.
   */
  join(downloadId: string, isAnyGoing: boolean, nowMilliseconds: number): void {
    if (!isAnyGoing) {
      this.goingIds.clear();
      this.finishedCount = 0;
      this.timeEstimator = new WorkTimeEstimator(nowMilliseconds);
    }
    this.goingIds.add(downloadId);
  }

  /** Notes that a download ended: a finished one counts as done, any other drops out. */
  noteEnded(download: Pick<Download, "id" | "state">): void {
    if (this.goingIds.delete(download.id) && download.state === "finished") {
      this.finishedCount++;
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
