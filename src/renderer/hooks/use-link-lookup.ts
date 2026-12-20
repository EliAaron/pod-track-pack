import { useState } from "react";
import type { Outcome } from "@shared/ipc/outcome";

/** How looking a pasted link up stands. */
export type LinkLookupState<TFound> =
  | { step: "idle" }
  | { step: "looking" }
  | { step: "found"; found: TFound }
  | { step: "failed"; reason: string };

/** A box for a pasted link and the lookup of what the link leads to. */
export interface LinkLookup<TFound> {
  link: string;
  setLink: (link: string) => void;
  state: LinkLookupState<TFound>;
  /** True while there is a link to look up and no lookup runs. */
  canLookUp: boolean;
  /** Looks the link up; how it goes shows in the state. */
  lookUp: () => void;
  /** Empties the box and forgets what was found. */
  reset: () => void;
}

/**
 * Keeps a pasted link and the state of looking it up.
 *
 * @param lookUpLink Finds what a link leads to; fails with a plain reason when it can't.
 */
export function useLinkLookup<TFound>(
  lookUpLink: (link: string) => Promise<Outcome<TFound>>,
): LinkLookup<TFound> {
  const [link, setLink] = useState("");
  const [state, setState] = useState<LinkLookupState<TFound>>({ step: "idle" });
  const canLookUp = link.trim() !== "" && state.step !== "looking";

  const lookUp = () => {
    if (!canLookUp) {
      return;
    }
    setState({ step: "looking" });
    lookUpLink(link.trim())
      .then((outcome) =>
        setState(
          outcome.isSuccess
            ? { step: "found", found: outcome.value }
            : { step: "failed", reason: outcome.failureReason },
        ),
      )
      .catch((error: unknown) => {
        console.error("Could not look the link up.", error);
        setState({ step: "failed", reason: "The link couldn't be looked up." });
      });
  };
  const reset = () => {
    setLink("");
    setState({ step: "idle" });
  };
  return { link, setLink, state, canLookUp, lookUp, reset };
}
