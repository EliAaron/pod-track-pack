import type { KeyboardEvent } from "react";

// Clicks and keys in the app's lists, shown as a table (`DataTable`) or as tiles (`TileGrid`).

/** Which keys were held during a click on a row or tile. */
export interface ClickModifiers {
  ctrlKey: boolean;
  shiftKey: boolean;
}

/** Elements inside a row or tile that handle clicks themselves (a click on them isn't one on the row or tile). */
const INTERACTIVE_ELEMENTS = "button, input, a, [role=checkbox], [role=menuitem], [role=slider]";

/** Elements that use Ctrl+A themselves (selecting their text). */
const TEXT_FIELDS = "input:not([type=checkbox]), textarea, [contenteditable=true]";

/** Elements that use the arrow keys themselves (moving in a text, a slider). */
const ARROW_KEY_CONTROLS =
  "input:not([type=checkbox]), textarea, select, [contenteditable=true], [role=slider]";

/**
 * Returns true if a click (or another mouse event) happened on one of the row's or tile's own controls,
 * e.g. its tick box, rather than on the row or tile itself.
 */
export function isOnInteractiveElement(event: { target: EventTarget | null }): boolean {
  return event.target instanceof Element && event.target.closest(INTERACTIVE_ELEMENTS) !== null;
}

/**
 * True if an arrow key pressed in a list goes to a control that uses it (e.g. typing in a rename box), or
 * comes from outside the list's own elements (e.g. a row's menu, shown elsewhere on the page, whose key
 * presses still reach the list through React). The list then leaves the key alone.
 */
export function isArrowKeyForControl(target: EventTarget, list: HTMLElement): boolean {
  return (
    !(target instanceof Element) || !list.contains(target) || target.matches(ARROW_KEY_CONTROLS)
  );
}

/**
 * Handles Ctrl+A pressed in a list, on the list itself or one of its entries (not in a text box such as
 * a rename box, which selects its own text, nor in a menu shown elsewhere on the page): calls
 * `selectAll` and returns true. Without `selectAll` (a list that selects one entry at a time), or for
 * any other key, it does nothing and returns false.
 */
export function handleSelectAllKey(
  event: KeyboardEvent<HTMLElement>,
  selectAll: (() => void) | undefined,
): boolean {
  const { target } = event;
  const isSelectAllKey =
    event.code === "KeyA" && event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey;
  const isForList =
    target instanceof Element &&
    event.currentTarget.contains(target) &&
    !target.matches(TEXT_FIELDS);
  if (!selectAll || !isSelectAllKey || !isForList) {
    return false;
  }
  // Keeps the browser from selecting all the page's text as well
  event.preventDefault();
  selectAll();
  return true;
}
