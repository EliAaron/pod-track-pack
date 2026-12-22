import { stat } from "node:fs/promises";

/** How often the file's size is looked at. */
const LOOK_INTERVAL_MILLISECONDS = 500;

/** The highest fraction told while the file is written: its end comes only with the writer's own end. */
const HIGHEST_TOLD_FRACTION = 0.99;

/**
 * Follows how large a file grows while another program writes it, as a fraction of the size it is
 * expected to reach (e.g. a video whose picture and sound ffmpeg joins). A file that isn't there yet
 * counts as empty.
 */
export class FileGrowthWatcher {
  private timer: ReturnType<typeof setInterval> | undefined;
  private isLooking = false;

  /**
   * Starts looking at the file every half second, telling each new fraction (0 to 0.99); a watcher
   * already started is stopped first.
   */
  start(filePath: string, expectedBytes: number, onFraction: (fraction: number) => void): void {
    this.stop();
    let lastFraction = -1;
    const lookOnce = async () => {
      if (this.isLooking) {
        return;
      }
      this.isLooking = true;
      try {
        const bytes = await readFileBytes(filePath);
        const fraction = Math.min(HIGHEST_TOLD_FRACTION, bytes / Math.max(1, expectedBytes));
        if (this.timer !== undefined && fraction > lastFraction) {
          lastFraction = fraction;
          onFraction(fraction);
        }
      } finally {
        this.isLooking = false;
      }
    };
    this.timer = setInterval(() => {
      lookOnce().catch((error: unknown) =>
        console.error("A file's size could not be told.", error),
      );
    }, LOOK_INTERVAL_MILLISECONDS);
  }

  /** Stops looking. */
  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}

/** Returns a file's size; 0 for a file that isn't there (yet, or any more). */
async function readFileBytes(filePath: string): Promise<number> {
  try {
    return (await stat(filePath)).size;
  } catch {
    return 0;
  }
}
