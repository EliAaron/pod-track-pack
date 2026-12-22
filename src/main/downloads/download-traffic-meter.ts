import type { DownloadTraffic } from "@shared/downloads/download";

/** How far back a download's speed now is measured. */
const SPEED_WINDOW_MILLISECONDS = 3000;

/** How many whole seconds the history of the traffic holds. */
export const TRAFFIC_HISTORY_SECONDS = 60;

const MILLISECONDS_PER_SECOND = 1000;

/** How much of one download had arrived at one moment. */
interface ArrivalPoint {
  atMilliseconds: number;
  receivedBytes: number;
}

/**
 * Follows how much the downloads fetch: each one's speed now, all of them together, and second by second
 * over the last minute.
 */
export class DownloadTrafficMeter {
  /** Each followed download's recent arrivals, by download id: the last 3 seconds and one before them. */
  private readonly recentArrivals = new Map<string, ArrivalPoint[]>();
  /** The bytes that arrived in each second, by the second's number since 1970. */
  private readonly bytesBySecond = new Map<number, number>();

  /** Notes how much of a download has arrived in all; a count that starts over is a new fetch of it. */
  noteReceived(downloadId: string, receivedBytes: number, nowMilliseconds: number): void {
    const arrivals = this.recentArrivals.get(downloadId) ?? [];
    const latestPoint = arrivals.at(-1);
    const isStartedOver = latestPoint !== undefined && receivedBytes < latestPoint.receivedBytes;
    const newBytes =
      latestPoint && !isStartedOver ? receivedBytes - latestPoint.receivedBytes : receivedBytes;
    const keptArrivals = isStartedOver ? [] : arrivals;
    keptArrivals.push({ atMilliseconds: nowMilliseconds, receivedBytes });
    this.recentArrivals.set(downloadId, dropOutdatedPoints(keptArrivals, nowMilliseconds));
    this.addToSecond(toSecondNumber(nowMilliseconds), newBytes);
  }

  /** Stops following a download (it stopped fetching): it no longer counts in the speed now. */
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

  /** Returns all downloads' speed now together, and the bytes of each of the last 60 whole seconds. */
  readTraffic(nowMilliseconds: number): DownloadTraffic {
    const currentSecond = toSecondNumber(nowMilliseconds);
    this.dropOutdatedSeconds(currentSecond);
    const lastMinuteBytesBySecond = Array.from(
      { length: TRAFFIC_HISTORY_SECONDS },
      (_unused, index) =>
        this.bytesBySecond.get(currentSecond - TRAFFIC_HISTORY_SECONDS + index) ?? 0,
    );
    const bytesPerSecond = [...this.recentArrivals.keys()].reduce(
      (sum, downloadId) => sum + (this.readSpeed(downloadId, nowMilliseconds) ?? 0),
      0,
    );
    return { bytesPerSecond, lastMinuteBytesBySecond };
  }

  /** True while a download is followed, or anything arrived in the last minute. */
  isActive(nowMilliseconds: number): boolean {
    this.dropOutdatedSeconds(toSecondNumber(nowMilliseconds));
    return (
      this.recentArrivals.size > 0 || [...this.bytesBySecond.values()].some((bytes) => bytes > 0)
    );
  }

  private addToSecond(secondNumber: number, byteCount: number): void {
    this.bytesBySecond.set(secondNumber, (this.bytesBySecond.get(secondNumber) ?? 0) + byteCount);
  }

  /** Forgets the seconds before the last minute. */
  private dropOutdatedSeconds(currentSecond: number): void {
    for (const secondNumber of this.bytesBySecond.keys()) {
      if (secondNumber < currentSecond - TRAFFIC_HISTORY_SECONDS) {
        this.bytesBySecond.delete(secondNumber);
      }
    }
  }
}

function toSecondNumber(atMilliseconds: number): number {
  return Math.floor(atMilliseconds / MILLISECONDS_PER_SECOND);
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
