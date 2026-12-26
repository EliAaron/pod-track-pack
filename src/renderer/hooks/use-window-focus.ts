import { useEffect } from "react";
import { useStableCallback } from "./use-stable-callback";

/** Calls `onFocus` whenever the window gets the focus, e.g. as the user comes back from another program. */
export function useWindowFocus(onFocus: () => void): void {
  const callLatest = useStableCallback(onFocus);
  useEffect(() => {
    window.addEventListener("focus", callLatest);
    return () => window.removeEventListener("focus", callLatest);
  }, [callLatest]);
}
