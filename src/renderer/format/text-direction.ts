/** Unicode's mark before a text whose direction is its own first letter's ("first strong isolate"). */
const DIRECTION_ISOLATE_START = "\u2068";

/** Unicode's mark after such a text ("pop directional isolate"). */
const DIRECTION_ISOLATE_END = "\u2069";

/**
 * Wraps a name or title of any language so it can stand inside a written line (e.g. a tooltip's): a
 * Hebrew one then keeps its right-to-left order to itself, instead of pulling in the numbers and
 * punctuation around it. In drawn content a `<bdi>` element does the same.
 */
export function isolateDirection(text: string): string {
  return `${DIRECTION_ISOLATE_START}${text}${DIRECTION_ISOLATE_END}`;
}
