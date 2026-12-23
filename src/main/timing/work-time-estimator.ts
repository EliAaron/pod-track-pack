import type { WorkTimes } from "@shared/timing/work-times";

/** How far back the work's recent speed is measured. */
const RECENT_SPEED_WINDOW_MILLISECONDS = 20_000;

/** How long the work must have moved before its end is estimated. */
const SHORTEST_ESTIMATED_WORK_MILLISECONDS = 3000;

/**
 * How quickly the estimate follows a change of the work's speed: in this time it moves about two-thirds
 * of the way to the end measured anew.
 */
const ESTIMATE_SMOOTHING_MILLISECONDS = 4000;

/**
 * How many times shorter the time left measured anew must be than the estimate's for the estimate to go
 * to it at once instead of gliding there (e.g. after a first estimate made while the work was still
 * speeding up).
 */
const SHORTER_TIME_LEFT_TAKEN_AT_ONCE_FACTOR = 3;

/** How far the work was at one moment. */
interface ProgressPoint {
  atMilliseconds: number;
  doneFraction: number;
}

/**
 * Estimates when a piece of work ends from how far it is (0 to 1) as time goes on: by its speed over the
 * last 20 seconds, or, while it didn't move in that time, by its speed since it began to move, so the
 * expected end moves later while the work is stuck. The wait before anything is done (e.g. for a
 * server's answer) doesn't count in the speed. The estimate is smoothed, so it doesn't jump about, apart
 * from going at once to an end measured much earlier. Work that was interrupted carries on: how long it
 * went on before counts in its time, not in its speed now.
 */
export class WorkTimeEstimator {
  /**
   * When the work began, its earlier part counted: work that carries on seems to have begun that much
   * before it did.
   */
  private readonly startedAtMilliseconds: number;
  /** The points of the last 20 seconds, and always the latest one. */
  private recentPoints: ProgressPoint[] = [];
  /**
   * Where the work stood when it last began to move; null until the first note of work that carries on
   * (where it stands isn't known before).
   */
  private movingSince: ProgressPoint | null;
  private smoothedEndAtMilliseconds: number | null = null;
  private smoothedAtMilliseconds = 0;

  /**
   * @param beganAtMilliseconds When the work begins, or carries on.
   * @param earlierWorkMilliseconds How long it went on before it was interrupted; 0 for new work.
   */
  constructor(beganAtMilliseconds: number, earlierWorkMilliseconds = 0) {
    this.startedAtMilliseconds = beganAtMilliseconds - earlierWorkMilliseconds;
    this.movingSince =
      earlierWorkMilliseconds > 0 ? null : { atMilliseconds: beganAtMilliseconds, doneFraction: 0 };
  }

  /**
   * Notes how far the work is. A fraction below the last one (more work was added to it) starts the
   * measuring over, and the estimate with it.
   */
  noteProgress(doneFraction: number, nowMilliseconds: number): void {
    const fraction = Math.min(1, Math.max(0, doneFraction));
    const latestPoint = this.recentPoints.at(-1);
    if (latestPoint && fraction < latestPoint.doneFraction) {
      this.recentPoints = [];
      this.smoothedEndAtMilliseconds = null;
    }
    if (this.movingSince === null || fraction <= this.movingSince.doneFraction) {
      // Nothing (more) done yet: the time so far doesn't count in the work's speed
      this.recentPoints = [];
      this.movingSince = { atMilliseconds: nowMilliseconds, doneFraction: fraction };
    }
    this.recentPoints.push({ atMilliseconds: nowMilliseconds, doneFraction: fraction });
    this.recentPoints = this.recentPoints.filter(
      (point, index, points) =>
        index === points.length - 1 ||
        point.atMilliseconds >= nowMilliseconds - RECENT_SPEED_WINDOW_MILLISECONDS,
    );
  }

  /**
   * Returns when the work began and when it is expected to end, as of now (a time already past where the
   * work goes on beyond its estimate). Each call moves the smoothed estimate on by the time since the call
   * before.
   */
  readTimes(nowMilliseconds: number): WorkTimes {
    return {
      startedAtMilliseconds: this.startedAtMilliseconds,
      expectedEndAtMilliseconds: this.estimateEnd(nowMilliseconds),
    };
  }

  private estimateEnd(nowMilliseconds: number): number | null {
    const { movingSince } = this;
    const latestPoint = this.recentPoints.at(-1);
    if (!latestPoint || !movingSince || latestPoint.doneFraction <= movingSince.doneFraction) {
      return null;
    }
    const movingMilliseconds = nowMilliseconds - movingSince.atMilliseconds;
    if (movingMilliseconds < SHORTEST_ESTIMATED_WORK_MILLISECONDS) {
      return null;
    }
    if (latestPoint.doneFraction >= 1) {
      return latestPoint.atMilliseconds;
    }
    const fractionPerMillisecond =
      this.readRecentSpeed(latestPoint, nowMilliseconds) ??
      (latestPoint.doneFraction - movingSince.doneFraction) / movingMilliseconds;
    const measuredEnd = nowMilliseconds + (1 - latestPoint.doneFraction) / fractionPerMillisecond;
    return this.smooth(measuredEnd, nowMilliseconds);
  }

  /** The work's speed over the last 20 seconds, as a fraction a millisecond; null where it didn't move. */
  private readRecentSpeed(latestPoint: ProgressPoint, nowMilliseconds: number): number | null {
    const firstPoint = this.recentPoints.find(
      (point) => point.atMilliseconds >= nowMilliseconds - RECENT_SPEED_WINDOW_MILLISECONDS,
    );
    const measuredMilliseconds = nowMilliseconds - (firstPoint?.atMilliseconds ?? nowMilliseconds);
    if (
      !firstPoint ||
      latestPoint.doneFraction <= firstPoint.doneFraction ||
      measuredMilliseconds <= 0
    ) {
      return null;
    }
    return (latestPoint.doneFraction - firstPoint.doneFraction) / measuredMilliseconds;
  }

  /**
   * Moves the smoothed end towards the one measured now, by as much as the time since the last move; to
   * it at once where it leaves much less time than the smoothed one.
   */
  private smooth(measuredEnd: number, nowMilliseconds: number): number {
    const elapsedMilliseconds = nowMilliseconds - this.smoothedAtMilliseconds;
    this.smoothedAtMilliseconds = nowMilliseconds;
    const smoothedEnd = this.smoothedEndAtMilliseconds;
    const isMuchEarlier =
      smoothedEnd !== null &&
      (smoothedEnd - nowMilliseconds) / Math.max(1, measuredEnd - nowMilliseconds) >
        SHORTER_TIME_LEFT_TAKEN_AT_ONCE_FACTOR;
    if (smoothedEnd === null || isMuchEarlier) {
      this.smoothedEndAtMilliseconds = measuredEnd;
    } else {
      const weight = 1 - Math.exp(-elapsedMilliseconds / ESTIMATE_SMOOTHING_MILLISECONDS);
      this.smoothedEndAtMilliseconds = smoothedEnd + (measuredEnd - smoothedEnd) * weight;
    }
    return this.smoothedEndAtMilliseconds;
  }
}
