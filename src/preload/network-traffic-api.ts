import { ipcRenderer } from "electron";
import {
  NETWORK_TRAFFIC_CHANNELS,
  type NetworkTrafficApi,
  type TrafficHistory,
} from "@shared/network-traffic/network-traffic-ipc";
import { subscribeToMainProcessEvents } from "./main-process-events";

/** How many listeners the page has: the main process measures the traffic only while there is one. */
let listenerCount = 0;

/** Renderer side of the network traffic feature: forwards calls to the main process over IPC. */
export const networkTrafficApi: NetworkTrafficApi = {
  subscribeToHistory: (listener) => {
    const unsubscribe = subscribeToMainProcessEvents<TrafficHistory>(
      NETWORK_TRAFFIC_CHANNELS.historyChanged,
      listener,
    );
    listenerCount++;
    ipcRenderer.send(NETWORK_TRAFFIC_CHANNELS.follow);
    return () => {
      unsubscribe();
      listenerCount--;
      if (listenerCount === 0) {
        ipcRenderer.send(NETWORK_TRAFFIC_CHANNELS.unfollow);
      }
    };
  },
};
