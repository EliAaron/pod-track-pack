/** How long a held download waits before it is tried again by itself. */
const HELD_RETRY_INTERVAL_MILLISECONDS = 30 * 60 * 1000;

/** How many times in a row a download is held before it fails instead: a day of tries. */
const MOST_HOLDS_IN_A_ROW = 48;

/**
 * Tries held downloads again after a while (see `HELD_RETRY_INTERVAL_MILLISECONDS`), and gives up on a
 * download held for a day.
 */
export class HeldDownloadRetries {
  private readonly retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  /** How many times in a row each download was held, by download id. */
  private readonly holdCounts = new Map<string, number>();

  /** @param retry Tries a held download again; called once its wait is over. */
  constructor(private readonly retry: (downloadId: string) => void) {}

  /**
   * Holds a download, to be tried again after the wait. Returns when that is (milliseconds since 1970), or
   * null where it was held for long enough already: it should fail.
   */
  hold(downloadId: string, nowMilliseconds: number): number | null {
    const holdCount = (this.holdCounts.get(downloadId) ?? 0) + 1;
    this.stopWaiting(downloadId);
    if (holdCount > MOST_HOLDS_IN_A_ROW) {
      this.forget(downloadId);
      return null;
    }
    this.holdCounts.set(downloadId, holdCount);
    const retryTimer = setTimeout(() => {
      this.retryTimers.delete(downloadId);
      this.retry(downloadId);
    }, HELD_RETRY_INTERVAL_MILLISECONDS);
    this.retryTimers.set(downloadId, retryTimer);
    return nowMilliseconds + HELD_RETRY_INTERVAL_MILLISECONDS;
  }

  /** Stops waiting to try a held download again (it is tried now); its holds so far still count. */
  stopWaiting(downloadId: string): void {
    clearTimeout(this.retryTimers.get(downloadId));
    this.retryTimers.delete(downloadId);
  }

  /** Forgets a download's holds: it ended otherwise (finished, failed, or cancelled) or was removed. */
  forget(downloadId: string): void {
    this.stopWaiting(downloadId);
    this.holdCounts.delete(downloadId);
  }
}
