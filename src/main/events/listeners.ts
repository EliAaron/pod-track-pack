import type { Unsubscribe } from "@shared/ipc/subscription";

/**
 * The listeners of one kind of event inside the main process: whoever owns the event adds them through
 * `subscribe` and calls them all with `notify`. A listener that throws is logged and doesn't keep the
 * others from being called.
 */
export class Listeners<TValue = void> {
  private readonly listeners = new Set<(value: TValue) => void>();

  /** Adds a listener. Returns a function that removes it. */
  readonly subscribe = (listener: (value: TValue) => void): Unsubscribe => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Calls every listener with the value. */
  notify(value: TValue): void {
    for (const listener of this.listeners) {
      try {
        listener(value);
      } catch (error) {
        console.error("A listener failed.", error);
      }
    }
  }
}
