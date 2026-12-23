import type { Download } from "@shared/downloads/download";
import { readDownloadDoneFraction } from "@shared/downloads/download-progress";
import type { WorkTimes } from "@shared/timing/work-times";
import { WorkTimeEstimator } from "../timing/work-time-estimator";

/** What of a download its times are estimated by. */
type TimedDownload = Pick<Download, "form" | "state" | "fetchedFraction" | "convertedFraction">;

/**
 * Estimates when a download ends. Its two steps go at their own speeds: fetching at the line's, and the
 * second step (converting its sound, joining a video's picture and sound) at the computer's, often while
 * the sound still arrives. So once the second step has gone on for a while, the download is expected to
 * end when the later of the two steps does; until then, by how far it is as a whole.
 */
export class DownloadTimeEstimator {
  private readonly wholeEstimator: WorkTimeEstimator;
  private readonly fetchEstimator: WorkTimeEstimator;
  private readonly secondStepEstimator: WorkTimeEstimator;

  /**
   * @param beganAtMilliseconds When the download begins, or carries on.
   * @param earlierWorkMilliseconds How long it was worked on before it was paused; 0 for a new one.
   */
  constructor(beganAtMilliseconds: number, earlierWorkMilliseconds = 0) {
    const createEstimator = () =>
      new WorkTimeEstimator(beganAtMilliseconds, earlierWorkMilliseconds);
    this.wholeEstimator = createEstimator();
    this.fetchEstimator = createEstimator();
    this.secondStepEstimator = createEstimator();
  }

  /**
   * Notes how far the download is now. A fraction that can't be told yet (e.g. while the size of what is
   * fetched isn't known) counts as nothing done, so the time until it can be doesn't count in the speed.
   */
  noteProgress(download: TimedDownload, nowMilliseconds: number): void {
    const fetchedFraction = download.state === "fetching" ? download.fetchedFraction : 1;
    this.wholeEstimator.noteProgress(readDownloadDoneFraction(download) ?? 0, nowMilliseconds);
    this.fetchEstimator.noteProgress(fetchedFraction ?? 0, nowMilliseconds);
    this.secondStepEstimator.noteProgress(download.convertedFraction ?? 0, nowMilliseconds);
  }

  /** Returns when the download began and when it is expected to end, as of now. */
  readTimes(nowMilliseconds: number): WorkTimes {
    // Each estimator is read every time, so each one's smoothing moves on with the time
    const wholeTimes = this.wholeEstimator.readTimes(nowMilliseconds);
    const fetchEnd = this.fetchEstimator.readTimes(nowMilliseconds).expectedEndAtMilliseconds;
    const secondStepEnd =
      this.secondStepEstimator.readTimes(nowMilliseconds).expectedEndAtMilliseconds;
    if (fetchEnd === null || secondStepEnd === null) {
      return wholeTimes;
    }
    return { ...wholeTimes, expectedEndAtMilliseconds: Math.max(fetchEnd, secondStepEnd) };
  }
}
