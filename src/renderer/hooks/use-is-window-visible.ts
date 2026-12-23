import { useSyncExternalStore } from "react";

/** Returns true while the window can be seen: it isn't minimized or hidden. */
export function useIsWindowVisible(): boolean {
  return useSyncExternalStore(subscribeToVisibility, () => document.visibilityState === "visible");
}

function subscribeToVisibility(onChange: () => void): () => void {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}
