import type { Unsubscribe } from "@shared/ipc/subscription";
import { Listeners } from "../events/listeners";

/** Wait after a change before the status is worked out again, so a burst of changes does it once. */
const SETTLE_DELAY_MILLISECONDS = 50;

/** Something whose changes a derived status follows. */
type ChangeSubscription = (listener: () => void) => Unsubscribe;

/**
 * A status for the pages that is worked out from other parts of the main process (e.g. the channels with
 * their numbers of new episodes): worked out when asked for, again shortly after any of those parts
 * changes, and then sent to whoever follows it (the shape `registerStatusFollowers` takes).
 */
export class DerivedStatus<TStatus> {
  private status: { value: TStatus } | undefined;
  private settleTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly statusListeners = new Listeners<TStatus>();

  /**
   * @param workOut Works the status out from the parts' current state.
   * @param changeSubscriptions The `subscribe` functions of the parts it is worked out from.
   */
  constructor(
    private readonly workOut: () => TStatus,
    changeSubscriptions: readonly ChangeSubscription[],
  ) {
    for (const subscribe of changeSubscriptions) {
      subscribe(() => this.noteChange());
    }
  }

  /** Calls the listener with the status after every change. */
  readonly subscribeToStatus = this.statusListeners.subscribe;

  getStatus(): TStatus {
    this.status ??= { value: this.workOut() };
    return this.status.value;
  }

  private noteChange(): void {
    this.status = undefined;
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(
      () => this.statusListeners.notify(this.getStatus()),
      SETTLE_DELAY_MILLISECONDS,
    );
  }
}
