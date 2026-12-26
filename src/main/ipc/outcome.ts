import type { Outcome } from "@shared/ipc/outcome";
import { describeFailure, isStoppedOnRequest, PlainFailure } from "../failures/plain-failure";

/**
 * Does a page's request and returns its outcome: the value, or the reason it failed in plain words (an
 * unexpected failure is also logged). So the reason reaches the page as it is, not wrapped in an error.
 */
export async function toOutcome<TValue>(
  work: () => TValue | Promise<TValue>,
): Promise<Outcome<TValue>> {
  try {
    return { isSuccess: true, value: await work() };
  } catch (error) {
    if (!(error instanceof PlainFailure) && !isStoppedOnRequest(error)) {
      console.error("A request failed unexpectedly.", error);
    }
    return { isSuccess: false, failureReason: describeFailure(error) };
  }
}
