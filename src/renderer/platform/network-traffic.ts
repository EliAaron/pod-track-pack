import type { Unsubscribe } from "@shared/ipc/subscription";
import type { TrafficHistory } from "@shared/network-traffic/network-traffic-ipc";
import { getPreloadApi } from "./preload-api-access";

/**
 * Calls the listener with the network traffic of the last two minutes, now and a few times a second; the
 * traffic is measured only while someone listens.
 */
export function subscribeToTrafficHistory(
  listener: (history: TrafficHistory) => void,
): Unsubscribe {
  return getPreloadApi().networkTraffic.subscribeToHistory(listener);
}
