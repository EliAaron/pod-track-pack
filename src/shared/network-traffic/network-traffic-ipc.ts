import type { Unsubscribe } from "@shared/ipc/subscription";

/** How far back the network traffic is followed. */
export const TRAFFIC_HISTORY_MILLISECONDS = 120_000;

/** The time between two samples of the network traffic, and between two histories sent to a page. */
export const TRAFFIC_SAMPLE_INTERVAL_MILLISECONDS = 250;

/**
 * How fast this computer and the app's downloads received data from the network, over the last two
 * minutes. Each list holds one sample an interval, the oldest first, up to the latest one's time.
 */
export interface TrafficHistory {
  /** When the latest samples are of (milliseconds since 1970): a little before the history was made. */
  latestAtMilliseconds: number;
  /** What the app's downloads received, in bytes a second. */
  downloadsBytesPerSecond: number[];
  /**
   * What the whole computer received, the app's downloads included, in bytes a second; null where it wasn't
   * measured (it is only while a page follows the traffic).
   */
  totalBytesPerSecond: (number | null)[];
}

/** IPC channel names of the network traffic feature. */
export const NETWORK_TRAFFIC_CHANNELS = {
  follow: "network-traffic:follow",
  unfollow: "network-traffic:unfollow",
  historyChanged: "network-traffic:history-changed",
} as const;

/** API of the network traffic feature, exposed to the renderer by the preload script. */
export interface NetworkTrafficApi {
  /**
   * Calls the listener with the traffic's history now and after every sample. The traffic is measured
   * while someone listens, so unsubscribe while it isn't shown.
   */
  subscribeToHistory(listener: (history: TrafficHistory) => void): Unsubscribe;
}
