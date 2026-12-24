/** Unicode's mark before a text whose direction is its own first letter's ("first strong isolate"). */
const DIRECTION_ISOLATE_START = "\u2068";

/** Unicode's mark before a text that reads left to right whatever its letters ("left-to-right isolate"). */
const LEFT_TO_RIGHT_ISOLATE_START = "\u2066";

/** Unicode's mark after a text that one of the marks above starts ("pop directional isolate"). */
const DIRECTION_ISOLATE_END = "\u2069";

/**
 * Wraps a name or title of any language so it can stand inside a written line (e.g. a tooltip's): a
 * Hebrew one then keeps its right-to-left order to itself, instead of pulling in the numbers and
 * punctuation around it. In drawn content a `<bdi>` element does the same.
 */
export function isolateDirection(text: string): string {
  return `${DIRECTION_ISOLATE_START}${text}${DIRECTION_ISOLATE_END}`;
}

/**
 * Wraps a text that reads left to right whatever its letters, e.g. a file's name (from its date to its
 * extension, also with a Hebrew title in it), so it can stand inside a written line: the Hebrew in it then
 * keeps its right-to-left order to itself. In drawn content `dir="ltr"` does the same.
 */
export function isolateLeftToRight(text: string): string {
  return `${LEFT_TO_RIGHT_ISOLATE_START}${text}${DIRECTION_ISOLATE_END}`;
}
