import { createContext, use } from "react";

/**
 * How much width a list has: all of the page's, half of it, or half of so little that its heading has no
 * room for the words of the ticked files' buttons ("tightHalf").
 */
export type ListWidth = "full" | "half" | "tightHalf";

/** How much width the list around has. */
export const ListWidthContext = createContext<ListWidth>("full");

/** The least width, in pixels, in which two lists stand side by side; in less they are stacked. */
const NARROWEST_SIDE_BY_SIDE_PIXELS = 900;

/** Returns true where two lists have room to stand side by side. */
export function hasRoomSideBySide(widthPixels: number): boolean {
  return widthPixels >= NARROWEST_SIDE_BY_SIDE_PIXELS;
}

/**
 * Returns true inside a list that has half the width: its rows show their buttons only under the mouse
 * (or with the keyboard focus), which leaves the files' names more room.
 */
export function useIsNarrowList(): boolean {
  return use(ListWidthContext) !== "full";
}

/** Returns true where a list's heading has room for the words of the ticked files' buttons. */
export function useHasRoomForButtonWords(): boolean {
  return use(ListWidthContext) !== "tightHalf";
}
