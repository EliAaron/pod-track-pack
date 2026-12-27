import { useRef, useState } from "react";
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
    void settleLookup(lookUpLink(link.trim())).then(setState);
  };
  const reset = () => {
    setLink("");
    setState({ step: "idle" });
  };
  return { link, setLink, state, canLookUp, lookUp, reset };
}

/** A box for a pasted link whose lookup starts by itself. */
export type ImmediateLinkLookup<TFound> = Pick<LinkLookup<TFound>, "link" | "setLink" | "state">;

/**
 * Keeps a link that is looked up as soon as it is in the box, and the state of that; another link that takes
 * its place meanwhile is looked up instead.
 *
 * @param lookUpLink Finds what a link leads to; fails with a plain reason when it can't.
 */
export function useImmediateLinkLookup<TFound>(
  lookUpLink: (link: string) => Promise<Outcome<TFound>>,
): ImmediateLinkLookup<TFound> {
  const [link, setLink] = useState("");
  const [state, setState] = useState<LinkLookupState<TFound>>({ step: "idle" });
  const lastLookedUpRef = useRef("");

  const lookUp = (newLink: string) => {
    lastLookedUpRef.current = newLink;
    if (newLink === "") {
      setState({ step: "idle" });
      return;
    }
    setState({ step: "looking" });
    void settleLookup(lookUpLink(newLink)).then((settledState) => {
      if (lastLookedUpRef.current === newLink) {
        setState(settledState);
      }
    });
  };
  return {
    link,
    setLink: (newText) => {
      setLink(newText);
      const newLink = newText.trim();
      if (newLink !== lastLookedUpRef.current) {
        lookUp(newLink);
      }
    },
    state,
  };
}

/** Returns how a lookup stands once it has ended, whichever way. */
async function settleLookup<TFound>(
  lookup: Promise<Outcome<TFound>>,
): Promise<LinkLookupState<TFound>> {
  try {
    const outcome = await lookup;
    return outcome.isSuccess
      ? { step: "found", found: outcome.value }
      : { step: "failed", reason: outcome.failureReason };
  } catch (error) {
    console.error("Could not look the link up.", error);
    return { step: "failed", reason: "Link lookup failed." };
  }
}
