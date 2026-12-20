import { ipcRenderer } from "electron";
import type { Unsubscribe } from "@shared/ipc/subscription";

/**
 * Receives the values the main process sends on one channel and remembers the latest.
 * Listening starts when the preload script runs, before the page's own code, so no value is missed:
 * a page that subscribes later immediately receives the latest value.
 */
export class LatestValueChannel<TValue> {
  private latestValue: { value: TValue } | undefined;
  private readonly listeners = new Set<(value: TValue) => void>();

  constructor(channel: string) {
    ipcRenderer.on(channel, (_event, value: TValue) => this.publish(value));
  }

  /** Calls the listener with every new value, starting right away with the latest one (if any). */
  subscribe(listener: (value: TValue) => void): Unsubscribe {
    this.listeners.add(listener);
    if (this.latestValue) {
      listener(this.latestValue.value);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private publish(value: TValue): void {
    this.latestValue = { value };
    for (const listener of this.listeners) {
      listener(value);
    }
  }
}
