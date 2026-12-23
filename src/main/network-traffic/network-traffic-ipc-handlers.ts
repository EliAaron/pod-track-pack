import { ipcMain, type WebContents } from "electron";
import { NETWORK_TRAFFIC_CHANNELS } from "@shared/network-traffic/network-traffic-ipc";
import type { NetworkTraffic } from "./network-traffic";

/**
 * Registers the main-process handlers for the network traffic feature: the traffic is followed while a
 * page asks for it, and its history sent to the pages that do.
 */
export function registerNetworkTrafficIpcHandlers(networkTraffic: NetworkTraffic): void {
  const followingPages = new Set<WebContents>();
  const watchedPages = new WeakSet<WebContents>();
  const unfollow = (page: WebContents) => {
    followingPages.delete(page);
    if (followingPages.size === 0) {
      networkTraffic.stopFollowing();
    }
  };
  ipcMain.on(NETWORK_TRAFFIC_CHANNELS.follow, ({ sender }) => {
    followingPages.add(sender);
    if (!watchedPages.has(sender)) {
      watchedPages.add(sender);
      sender.once("destroyed", () => unfollow(sender));
    }
    networkTraffic.startFollowing();
    sender.send(NETWORK_TRAFFIC_CHANNELS.historyChanged, networkTraffic.getHistory());
  });
  ipcMain.on(NETWORK_TRAFFIC_CHANNELS.unfollow, ({ sender }) => unfollow(sender));
  networkTraffic.subscribeToHistory((history) => {
    for (const page of followingPages) {
      if (!page.isDestroyed()) {
        page.send(NETWORK_TRAFFIC_CHANNELS.historyChanged, history);
      }
    }
  });
}
