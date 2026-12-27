import { GoogleOutOfReach } from "./google-failures";
import { Patience } from "./patience";

/**
 * Does work with Google Drive, and begins it anew after a break in the connection. Fails with what the last
 * try failed with when Google can't be reached for about a minute.
 *
 * @param work Something that can be done twice: only Google's answer may have been lost.
 */
export async function waitOutBreaks<TResult>(work: () => Promise<TResult>): Promise<TResult> {
  const patience = new Patience();
  for (;;) {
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
