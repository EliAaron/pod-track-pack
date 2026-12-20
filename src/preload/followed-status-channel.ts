import { ipcRenderer } from "electron";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { LatestValueChannel } from "./latest-value-channel";

/**
 * A status of the main process that the page follows: asked for once, on the first subscription; from
 * then on the main process sends every change (see `registerStatusFollowers` in the main process), and a
 * later subscriber receives the latest status at once.
 */
export class FollowedStatusChannel<TStatus> {
  private readonly requestChannel: string;
  private readonly statusChannel: LatestValueChannel<TStatus>;
  private isRequested = false;

  constructor(channels: { requestStatus: string; statusChanged: string }) {
    this.requestChannel = channels.requestStatus;
    this.statusChannel = new LatestValueChannel<TStatus>(channels.statusChanged);
  }

  /** Calls the listener with the status, and again after every change. */
  subscribe(listener: (status: TStatus) => void): Unsubscribe {
    if (!this.isRequested) {
      this.isRequested = true;
      ipcRenderer.send(this.requestChannel);
    }
    return this.statusChannel.subscribe(listener);
  }
}
