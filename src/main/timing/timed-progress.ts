import type { WorkTimes } from "@shared/timing/work-times";
import { RepeatingTimer } from "./repeating-timer";
import { WorkTimeEstimator } from "./work-time-estimator";

/** How often the progress is reported again while the work goes on, with its times moved on. */
const REFRESH_INTERVAL_MILLISECONDS = 1000;

/**
 * Adds the times to a piece of work's progress as the work tells it: when the work began (when this was
 * made), and when it is expected to end. While the work goes on, the progress is reported again every
 * second with its times moved on, even where the work tells nothing new (e.g. while one large file is
 * written). `stop` ends that once the work is over.
 */
export class TimedProgress<TProgress extends object> {
  private readonly timeEstimator = new WorkTimeEstimator(Date.now());
  private readonly refresher = new RepeatingTimer(REFRESH_INTERVAL_MILLISECONDS, () =>
    this.reportLatest(),
  );
  private latestProgress: TProgress | null = null;

  /**
   * @param readDoneFraction Tells how far the work is (0 to 1) by its progress.
   * @param report Called with the progress and its times, whenever the work tells it and every second.
   */
  constructor(
    private readonly readDoneFraction: (progress: TProgress) => number,
    private readonly report: (progress: TProgress & { times: WorkTimes }) => void,
  ) {}

  /** Notes how far the work is, and reports it with its times. */
  note(progress: TProgress): void {
    this.latestProgress = progress;
    this.refresher.start();
    this.reportLatest();
  }

  /** Stops the reports: the work is over. */
  stop(): void {
    this.refresher.stop();
  }

  private reportLatest(): void {
    if (this.latestProgress === null) {
      return;
    }
    const nowMilliseconds = Date.now();
    this.timeEstimator.noteProgress(this.readDoneFraction(this.latestProgress), nowMilliseconds);
    this.report({ ...this.latestProgress, times: this.timeEstimator.readTimes(nowMilliseconds) });
  }
}
