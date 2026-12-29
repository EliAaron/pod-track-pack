import { GoogleOutOfReach } from "./google-failures";
import { Patience } from "./patience";

/**
 * Does work with Google Drive, and begins it anew after a break in the connection. Fails with what the last
 * try failed with when Google can't be reached for about a minute.
 *
 * @param work Something that can be done twice: only Google's answer may have been lost.
 * @param stopSignal Ends the waiting for the connection early: the work then fails.
 */
export async function waitOutBreaks<TResult>(
  work: () => Promise<TResult>,
  stopSignal?: AbortSignal,
): Promise<TResult> {
  const patience = new Patience(stopSignal);
  for (;;) {
    stopSignal?.throwIfAborted();
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof GoogleOutOfReach)) {
        throw error;
      }
      await patience.waitBeforeNextTry(error);
    }
  }
}
