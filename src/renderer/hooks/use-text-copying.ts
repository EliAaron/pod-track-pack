import { useEffect, useState } from "react";
import { copyText } from "@/platform/clipboard";

/** How long it is said that a text was copied. */
const COPIED_NOTE_MILLISECONDS = 1500;

/** Copying texts to the clipboard. */
interface TextCopying {
  copy: (text: string) => void;
  /** True for a moment after a text was copied, for saying so. */
  isCopied: boolean;
}

/** Returns a way to copy a text to the clipboard, and whether that was just done. */
export function useTextCopying(): TextCopying {
  const [isCopied, setIsCopied] = useState(false);
  useEffect(() => {
    if (!isCopied) {
      return undefined;
    }
    const timer = setTimeout(() => setIsCopied(false), COPIED_NOTE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = (text: string) => {
    copyText(text)
      .then(() => setIsCopied(true))
      .catch((error: unknown) => console.error("Could not copy to the clipboard.", error));
  };
  return { copy, isCopied };
}
