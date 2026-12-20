import { useState } from "react";
import type { Outcome } from "@shared/ipc/outcome";

/** How a request to queue a download stands. */
export type QueueRequestState =
  { step: "idle" } | { step: "asking" } | { step: "queued" } | { step: "failed"; reason: string };

/** A request to queue a download, and how it stands. */
interface QueueRequest {
  state: QueueRequestState;
  /** Makes the request; how it goes shows in the state. */
  ask: (request: () => Promise<Outcome<void>>) => void;
}

/** Keeps how a request to queue a download stands: asked, queued, or failed with a plain reason. */
export function useQueueRequest(): QueueRequest {
  const [state, setState] = useState<QueueRequestState>({ step: "idle" });
  const ask = (request: () => Promise<Outcome<void>>) => {
    setState({ step: "asking" });
    request()
      .then((outcome) =>
        setState(
          outcome.isSuccess
            ? { step: "queued" }
            : { step: "failed", reason: outcome.failureReason },
        ),
      )
      .catch((error: unknown) => {
        console.error("Could not queue the download.", error);
        setState({ step: "failed", reason: "The download couldn't be started." });
      });
  };
  return { state, ask };
}
