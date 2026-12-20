import type { KeyboardEvent } from "react";
import { isArrowKeyForControl } from "@/components/list-input";

/** How far Ctrl+Up and Ctrl+Down scroll (as far as an arrow key scrolls in Chromium). */
const SCROLL_STEP_PIXELS = 40;

/** Where each scrolling area's smooth scroll is heading while it moves, so quick key presses add up. */
const scrollTargetPixelsByContainer = new WeakMap<HTMLElement, number>();

/** Attribute holding each drawn row's place in the table's order (a long table draws only some rows). */
export const ROW_INDEX_ATTRIBUTE = "data-row-index";

/** Rows moved by each arrow key. */
const ROW_STEPS_BY_KEY: Readonly<Record<string, number>> = { ArrowUp: -1, ArrowDown: 1 };

/** What a table's arrow keys work on. */
interface TableArrowKeyOptions {
  /** The rows' ids in the order shown. */
  shownRowIds: readonly string[];
  /** The row the arrow keys move from, or null to start at the first (Down) or last (Up) row. */
  activeRowId: string | null;
  /**
   * Called with the row the arrow keys moved to; `extendsSelection` is true with Shift (the selection then
   * reaches from where it started to this row, like a Shift-click).
   */
  onMoveToRow: (rowId: string, extendsSelection: boolean) => void;
}

/**
 * Handles the arrow keys pressed in a table's scrolling area, as in a file list: Up and Down move to the
 * previous or next row (scrolled into view below the header, which stays at the top), Shift+Up and
 * Shift+Down extend the selection to it; Ctrl+Up and Ctrl+Down scroll the table instead. Keys meant for a control in the table (e.g. typing in a rename
 * box) are left to it.
 */
export function handleTableArrowKey(
  event: KeyboardEvent<HTMLElement>,
  options: TableArrowKeyOptions,
): void {
  const rowStep = ROW_STEPS_BY_KEY[event.key];
  const container = event.currentTarget;
  const isScrolling = event.ctrlKey && !event.shiftKey;
  const isMoving = !event.ctrlKey;
  if (rowStep === undefined || event.altKey || event.metaKey || (!isScrolling && !isMoving)) {
    return;
  }
  if (event.defaultPrevented || isArrowKeyForControl(event.target, container)) {
    return;
  }
  // Keeps the browser from scrolling as well
  event.preventDefault();
  if (isScrolling) {
    scrollSmoothlyTo(container, findScrollTarget(container) + rowStep * SCROLL_STEP_PIXELS);
  } else {
    moveToNeighborRow(container, rowStep, event.shiftKey, options);
  }
}

/** Moves to the row a step away from the active one and scrolls it into view. */
function moveToNeighborRow(
  container: HTMLElement,
  rowStep: number,
  extendsSelection: boolean,
  { shownRowIds, activeRowId, onMoveToRow }: TableArrowKeyOptions,
): void {
  const activeRowIndex = activeRowId === null ? -1 : shownRowIds.indexOf(activeRowId);
  const rowIndex = findNeighborIndex(shownRowIds.length, activeRowIndex, rowStep);
  const rowId = rowIndex === undefined ? undefined : shownRowIds[rowIndex];
  if (rowIndex === undefined || rowId === undefined) {
    return;
  }
  onMoveToRow(rowId, extendsSelection);
  scrollRowIntoView(container, rowIndex);
}

/**
 * The index a step away from the current one, kept within the list. Without a current index (-1): the
 * first going down, the last going up. Undefined for an empty list.
 */
function findNeighborIndex(count: number, currentIndex: number, step: number): number | undefined {
  if (count === 0) {
    return undefined;
  }
  if (currentIndex < 0) {
    return step > 0 ? 0 : count - 1;
  }
  return Math.min(Math.max(currentIndex + step, 0), count - 1);
}

/**
 * Scrolls the table just enough to show a row in full, below the header that stays at the top. A table
 * as tall as all its rows (in an area that scrolls as a whole) has that area scroll instead.
 */
function scrollRowIntoView(container: HTMLElement, rowIndex: number): void {
  // A neighbor of the row moved from is always drawn, also in a long table that draws only some rows
  const row = container.querySelector(`tbody tr[${ROW_INDEX_ATTRIBUTE}="${rowIndex}"]`);
  if (!row) {
    return;
  }
  if (container.scrollHeight <= container.clientHeight) {
    row.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return;
  }
  const headerHeightPixels = container.querySelector("thead")?.offsetHeight ?? 0;
  const containerTopPixels = container.getBoundingClientRect().top + container.clientTop;
  const visibleTopPixels = containerTopPixels + headerHeightPixels;
  const visibleBottomPixels = containerTopPixels + container.clientHeight;
  const rowBounds = row.getBoundingClientRect();
  let scrollDistancePixels = 0;
  if (rowBounds.top < visibleTopPixels) {
    scrollDistancePixels = rowBounds.top - visibleTopPixels;
  } else if (rowBounds.bottom > visibleBottomPixels) {
    scrollDistancePixels = rowBounds.bottom - visibleBottomPixels;
  }
  if (scrollDistancePixels !== 0) {
    // Measured where the table is now, also while a previous smooth scroll still moves it
    scrollSmoothlyTo(container, container.scrollTop + scrollDistancePixels);
  }
}

/** Where a scrolling area is scrolled to, or heading while a smooth scroll moves it. */
function findScrollTarget(container: HTMLElement): number {
  return scrollTargetPixelsByContainer.get(container) ?? container.scrollTop;
}

/** Scrolls smoothly to a position (kept within the content); a scroll still moving is redirected there. */
function scrollSmoothlyTo(container: HTMLElement, topPixels: number): void {
  const maximumTopPixels = container.scrollHeight - container.clientHeight;
  const targetPixels = Math.min(Math.max(topPixels, 0), maximumTopPixels);
  if (Math.abs(targetPixels - findScrollTarget(container)) < 1) {
    return;
  }
  scrollTargetPixelsByContainer.set(container, targetPixels);
  container.addEventListener("scrollend", () => scrollTargetPixelsByContainer.delete(container), {
    once: true,
  });
  container.scrollTo({ top: targetPixels, behavior: "smooth" });
}
