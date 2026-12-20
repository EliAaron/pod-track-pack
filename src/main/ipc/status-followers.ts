import { ipcMain, type WebContents } from "electron";
import type { Unsubscribe } from "@shared/ipc/subscription";

/** A status that pages can follow: its current value, and a way to hear of its changes. */
interface FollowableStatus<TStatus> {
  getStatus(): TStatus;
  /** Calls the listener with the status whenever it changes. */
  subscribeToStatus(listener: (status: TStatus) => void): Unsubscribe;
}

/** The channels of a followed status: the pages' request, and the status sent to them. */
interface StatusFollowerChannels {
  requestStatus: string;
  statusChanged: string;
}

/**
 * Sends a status to every page that asks for it: at once, then after every change, until the page goes
 * (see `FollowedStatusChannel` in the preload script for the page's side).
 */
export function registerStatusFollowers<TStatus>(
  source: FollowableStatus<TStatus>,
  channels: StatusFollowerChannels,
): void {
  const followingPages = new Set<WebContents>();
  ipcMain.on(channels.requestStatus, (event) => {
    followingPages.add(event.sender);
    event.sender.send(channels.statusChanged, source.getStatus());
  });
  source.subscribeToStatus((status) => {
    for (const page of followingPages) {
      if (page.isDestroyed()) {
        followingPages.delete(page);
      } else {
        page.send(channels.statusChanged, status);
      }
    }
  });
}
