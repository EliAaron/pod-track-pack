import { setTimeout as wait } from "node:timers/promises";

/** How long is waited before each next try, one after the other: about a minute in all. */
const WAITS_SECONDS = [1, 2, 4, 8, 16, 30] as const;

/** How much longer a wait can be, by chance, so that several programs don't all try again at once. */
const LONGEST_EXTRA_FRACTION = 0.25;

/**
 * How long work with Google Drive is tried again after it was cut off or refused for the moment: each time
 * after a longer wait, until it was tried for about a minute without getting any further.
 */
export class Patience {
  private triesWithoutProgress = 0;

  /** @param stopSignal Ends a wait early: it then fails. */
  constructor(private readonly stopSignal?: AbortSignal) {}

  /** Notes that the work got further: the waits begin anew. */
  noteProgress(): void {
    this.triesWithoutProgress = 0;
  }

  /** Waits before the next try; fails with what the last one failed with when it was tried long enough. */
  async waitBeforeNextTry(lastFailure: unknown): Promise<void> {
    const waitSeconds = WAITS_SECONDS[this.triesWithoutProgress];
    if (waitSeconds === undefined) {
      throw lastFailure;
    }
    this.triesWithoutProgress++;
    const waitMilliseconds = waitSeconds * 1000 * (1 + Math.random() * LONGEST_EXTRA_FRACTION);
    await wait(waitMilliseconds, undefined, { signal: this.stopSignal });
  }
}
