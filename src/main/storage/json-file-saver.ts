import { writeJsonFileSafely } from "./json-file";

/** Wait before trying again to save a file that couldn't be written. */
const RETRY_DELAY_MILLISECONDS = 1000;

/**
 * Saves a JSON file without ever throwing: if writing fails (e.g. Windows keeps the file locked longer
 * than `writeJsonFileSafely` waits), the error is logged and the latest value is saved again a moment
 * later, so a failed save never stops the app with an error message. A newer save replaces a pending one.
 */
export class JsonFileSaver {
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * @param filePath The file to write.
   * @param fileDescription What the file holds, for the log (e.g. "Settings").
   */
  constructor(
    private readonly filePath: string,
    private readonly fileDescription: string,
  ) {}

  /** Writes the value now, or, if that fails, again a moment later. */
  save(value: unknown): void {
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
    try {
      writeJsonFileSafely(this.filePath, value);
    } catch (error) {
      console.error(`${this.fileDescription} could not be saved; trying again shortly.`, error);
      this.retryTimer = setTimeout(() => this.save(value), RETRY_DELAY_MILLISECONDS);
    }
  }
}
