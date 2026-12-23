import { useEffect, useState } from "react";
import type { TrafficHistory } from "@shared/network-traffic/network-traffic-ipc";
import { subscribeToTrafficHistory } from "@/platform/network-traffic";

const EMPTY_HISTORY: TrafficHistory = {
  latestAtMilliseconds: 0,
  downloadsBytesPerSecond: [],
  totalBytesPerSecond: [],
};

/**
 * Returns the network traffic of the last two minutes, renewed a few times a second while it is
 * followed (the whole computer's is measured only then); otherwise as it last was.
 */
export function useTrafficHistory(isFollowed: boolean): TrafficHistory {
  const [history, setHistory] = useState(EMPTY_HISTORY);
  useEffect(() => (isFollowed ? subscribeToTrafficHistory(setHistory) : undefined), [isFollowed]);
  return history;
}
