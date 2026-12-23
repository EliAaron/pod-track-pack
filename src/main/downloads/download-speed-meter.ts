/** How far back a download's speed now is measured. */
const SPEED_WINDOW_MILLISECONDS = 3000;

const MILLISECONDS_PER_SECOND = 1000;

/** How much of one download had arrived at one moment. */
interface ArrivalPoint {
  atMilliseconds: number;
  receivedBytes: number;
}

/** Follows how fast each download is fetched, by what has arrived of it over the last seconds. */
export class DownloadSpeedMeter {
  /** Each followed download's recent arrivals, by download id: the last 3 seconds and one before them. */
  private readonly recentArrivals = new Map<string, ArrivalPoint[]>();

  /**
   * Notes how much of a download has arrived in all; a count that starts over is a new fetch of it.
   * Returns how much of that arrived since the last note: nothing for the first one, which may count what
   * was there already (a download that carries on).
   */
  noteReceived(downloadId: string, receivedBytes: number, nowMilliseconds: number): number {
    const arrivals = this.recentArrivals.get(downloadId) ?? [];
    const latestPoint = arrivals.at(-1);
    const isFirstNote = latestPoint === undefined || receivedBytes < latestPoint.receivedBytes;
    const keptArrivals = isFirstNote ? [] : arrivals;
    keptArrivals.push({ atMilliseconds: nowMilliseconds, receivedBytes });
    this.recentArrivals.set(downloadId, dropOutdatedPoints(keptArrivals, nowMilliseconds));
    return isFirstNote ? 0 : receivedBytes - latestPoint.receivedBytes;
  }

  /** Stops following a download (it stopped fetching). */
  forget(downloadId: string): void {
    this.recentArrivals.delete(downloadId);
  }

  /**
   * Returns a followed download's speed now, in bytes a second: 0 when nothing arrived lately; null before
   * it was measured, and for a download that isn't followed.
   */
  readSpeed(downloadId: string, nowMilliseconds: number): number | null {
    const arrivals = this.recentArrivals.get(downloadId);
    const latestPoint = arrivals?.at(-1);
    if (!arrivals || !latestPoint) {
      return null;
    }
    const windowStart = nowMilliseconds - SPEED_WINDOW_MILLISECONDS;
    if (latestPoint.atMilliseconds < windowStart) {
      return 0;
    }
    // Measured from the last point before the window, or from the first one of a fetch that began in it
    const basePoint =
      arrivals.findLast((point) => point.atMilliseconds <= windowStart) ?? arrivals[0];
    if (!basePoint || basePoint === latestPoint) {
      return null;
    }
    const measuredMilliseconds = nowMilliseconds - basePoint.atMilliseconds;
    const arrivedBytes = latestPoint.receivedBytes - basePoint.receivedBytes;
    return measuredMilliseconds > 0
      ? (arrivedBytes * MILLISECONDS_PER_SECOND) / measuredMilliseconds
      : null;
  }
}

/** Keeps the points of the speed's window, and the last one before it (what the window is measured from). */
function dropOutdatedPoints(points: ArrivalPoint[], nowMilliseconds: number): ArrivalPoint[] {
  const windowStart = nowMilliseconds - SPEED_WINDOW_MILLISECONDS;
  const firstKeptIndex = Math.max(
    0,
    points.findLastIndex((point) => point.atMilliseconds <= windowStart),
  );
  return points.slice(firstKeptIndex);
}
