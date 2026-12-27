import { useState } from "react";
import type { Outcome } from "@shared/ipc/outcome";

/** A request to the main process that may fail for a plain reason, and how it stands. */
interface PlainRequest {
  /** Follows a request that was just made; `onSuccess` is called with what it gave when it ended well. */
  follow: <TValue>(request: Promise<Outcome<TValue>>, onSuccess?: (value: TValue) => void) => void;
  isRunning: boolean;
  /** Why the last request failed, in plain words; null when it didn't. */
  failureReason: string | null;
  /** Takes the last failure back, e.g. once what it was about was changed. */
  forgetFailure: () => void;
}

/**
 * Keeps how a request stands, for the button or field that makes it and says why it failed.
 *
 * @param unexpectedFailureReason What is said when the request fails without a plain reason of its own.
 */
export function usePlainRequest(unexpectedFailureReason: string): PlainRequest {
  const [isRunning, setIsRunning] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const follow = <TValue>(
    request: Promise<Outcome<TValue>>,
    onSuccess?: (value: TValue) => void,
  ) => {
    setIsRunning(true);
    request
      .then((outcome) => {
        setFailureReason(outcome.isSuccess ? null : outcome.failureReason);
        if (outcome.isSuccess) {
          onSuccess?.(outcome.value);
        }
      })
      .catch((error: unknown) => {
        console.error(unexpectedFailureReason, error);
        setFailureReason(unexpectedFailureReason);
      })
      .finally(() => setIsRunning(false));
  };

  return { follow, isRunning, failureReason, forgetFailure: () => setFailureReason(null) };
}
