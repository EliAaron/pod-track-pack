import {
  TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS,
  type TrafficHistory,
} from "@shared/network-traffic/network-traffic-ipc";

/** The traffic at one moment, in bytes a second. */
export interface TrafficSample {
  downloadsBytesPerSecond: number;
  /** What the whole computer received; null where it wasn't measured. */
  totalBytesPerSecond: number | null;
}

/**
 * Returns the sample nearest to a moment (milliseconds since 1970): the latest for a later moment, the
 * oldest for an earlier one; undefined for an empty history.
 */
export function readTrafficSample(
  history: TrafficHistory,
  atMilliseconds: number,
): TrafficSample | undefined {
  const lastIndex = history.downloadsBytesPerSecond.length - 1;
  const samplesBack = Math.round(
    (history.latestAtMilliseconds - atMilliseconds) / TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS,
  );
  const index = Math.min(lastIndex, Math.max(0, lastIndex - samplesBack));
  const downloadsBytesPerSecond = history.downloadsBytesPerSecond[index];
  return downloadsBytesPerSecond === undefined
    ? undefined
    : {
        downloadsBytesPerSecond,
        totalBytesPerSecond: history.totalBytesPerSecond[index] ?? null,
      };
}
