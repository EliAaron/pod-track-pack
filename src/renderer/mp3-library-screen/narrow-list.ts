import { createContext, use } from "react";

/**
 * True inside lists that have half the width: their rows show their buttons only under the mouse (or with
 * the keyboard focus), which leaves the files' names more room.
 */
export const NarrowListContext = createContext(false);

/** Returns true inside a list that has half the width (see `NarrowListContext`). */
export function useIsNarrowList(): boolean {
  return use(NarrowListContext);
}
