import {
  TRAFFIC_HISTORY_MILLISECONDS,
  TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS,
  type TrafficHistory,
} from "@shared/network-traffic/network-traffic-ipc";
import { Listeners } from "../events/listeners";
import { RepeatingTimer } from "../timing/repeating-timer";
import { ByteCountSeries } from "./byte-count-series";
import { readComputerTraffic } from "./computer-traffic-reader";

/**
 * How long before now the latest sample is of: by then what arrived until its time has been counted.
 * Bytes noted after a pause count as arrived within this time.
 */
const SAMPLE_DELAY_MILLISECONDS = 500;

/** Samples kept from before the history's two minutes, so its far end can move out of sight. */
const EXTRA_SAMPLE_COUNT = 8;

const SAMPLE_COUNT =
  TRAFFIC_HISTORY_MILLISECONDS / TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS + 1 + EXTRA_SAMPLE_COUNT;

/** How far back the counts are kept: a little further than the oldest sample. */
const KEPT_MILLISECONDS =
  SAMPLE_COUNT * TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS + 2 * SAMPLE_DELAY_MILLISECONDS;

/**
 * How fast data arrives from the network: what the downloads receive, always counted, and what the whole
 * computer does, read only while the traffic is followed.
 */
export class NetworkTraffic {
  private readonly downloadsSeries = new ByteCountSeries(KEPT_MILLISECONDS);
  private readonly totalSeries = new ByteCountSeries(KEPT_MILLISECONDS);
  private readonly historyListeners = new Listeners<TrafficHistory>();
  private readonly sampleTimer = new RepeatingTimer(TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS, () =>
    this.historyListeners.notify(this.getHistory()),
  );
  /** Stops reading the computer's traffic; null while it isn't read. */
  private totalReadingStopper: AbortController | null = null;

  /** Calls the listener with the history a few times a second while the traffic is followed. */
  readonly subscribeToHistory = this.historyListeners.subscribe;

  /** Counts bytes that arrived for a download. */
  noteDownloaded(byteCount: number): void {
    const nowMilliseconds = Date.now();
    const latest = this.downloadsSeries.getLatest();
    const earliestArrival = nowMilliseconds - SAMPLE_DELAY_MILLISECONDS;
    if (latest === null || latest.atMilliseconds < earliestArrival) {
      this.downloadsSeries.note(latest?.byteCount ?? 0, earliestArrival);
    }
    this.downloadsSeries.note((latest?.byteCount ?? 0) + byteCount, nowMilliseconds);
  }

  /** Starts following the traffic; does nothing while it is followed. */
  startFollowing(): void {
    if (this.totalReadingStopper === null) {
      this.totalReadingStopper = new AbortController();
      void readComputerTraffic(
        (receivedBytes, atMilliseconds) => this.totalSeries.note(receivedBytes, atMilliseconds),
        this.totalReadingStopper.signal,
      );
      this.sampleTimer.start();
    }
  }

  /** Stops following the traffic: only what the downloads receive is still counted. */
  stopFollowing(): void {
    this.sampleTimer.stop();
    this.totalReadingStopper?.abort();
    this.totalReadingStopper = null;
  }

  /** Returns the traffic of the last two minutes. */
  getHistory(): TrafficHistory {
    // Notes that nothing more arrived until now
    this.noteDownloaded(0);
    const latestAtMilliseconds = roundDownToInterval(Date.now() - SAMPLE_DELAY_MILLISECONDS);
    const sampleTimes = Array.from(
      { length: SAMPLE_COUNT },
      (_, index) =>
        latestAtMilliseconds - (SAMPLE_COUNT - 1 - index) * TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS,
    );
    const downloadsBytesPerSecond = this.downloadsSeries
      .readSpeeds(sampleTimes)
      .map((speed) => speed ?? 0);
    return {
      latestAtMilliseconds,
      downloadsBytesPerSecond,
      // The two are counted apart: the computer never received less than the downloads
      totalBytesPerSecond: this.totalSeries
        .readSpeeds(sampleTimes)
        .map((speed, index) =>
          speed === null ? null : Math.max(speed, downloadsBytesPerSecond[index] ?? 0),
        ),
    };
  }
}

/** Rounds a time down to a whole sample interval, so every history has the same moments' samples. */
function roundDownToInterval(atMilliseconds: number): number {
  return (
    Math.floor(atMilliseconds / TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS) *
    TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS
  );
}
