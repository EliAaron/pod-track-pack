import { useEffect, useRef, type RefObject } from "react";
import { findListEntryElement } from "./glide-into-place";

/** How long a list is left alone after the user scrolled it, before it follows a row again. */
const REST_AFTER_USER_SCROLL_MILLISECONDS = 5000;

/**
 * A row this close to the list's top or bottom edge counts as out of view: it is brought to the middle. Less
 * in a list that shows only a few rows.
 */
const EDGE_MARGIN_PIXELS = 40;

/** The keys that scroll a list. */
const SCROLL_KEYS: ReadonlySet<string> = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
]);

/**
 * Keeps a row of a scrolling list in view as the row changes (e.g. the file being copied): whenever
 * `rowEntryId` names another row, the list scrolls smoothly to bring that row to its middle, unless the row
 * shows well inside it already; the row is kept in view too while the list's own height changes (e.g. a
 * panel opens above it). A list the user scrolled isn't moved any more: it follows again from the next row
 * once it was left alone for 5 seconds.
 *
 * @param scrollAreaRef The list's scrolling element; its rows carry their ids (`LIST_ENTRY_ID_ATTRIBUTE`)
 *   and are placed in it (give it `relative`).
 * @param rowEntryId The id of the row to keep in view; null while there is none.
 * @param isHeldBack True while rows are about to leave the list: it then waits until they have left, as
 *   the row isn't at its place before.
 */
export function useFollowRow(
  scrollAreaRef: RefObject<HTMLElement | null>,
  rowEntryId: string | null,
  isHeldBack: boolean,
): void {
  const lastUserScrollMillisecondsRef = useRef(Number.NEGATIVE_INFINITY);
  /** The row last taken up: each row is taken up once, when it becomes the one. */
  const takenUpEntryIdRef = useRef<string | null>(null);
  /** The row the list keeps in view now; null while it keeps none (e.g. since the user scrolled it). */
  const keptEntryIdRef = useRef<string | null>(null);

  useEffect(() => {
    const scrollArea = scrollAreaRef.current;
    if (!scrollArea) {
      return undefined;
    }
    const stopWatching = watchUserScrolling(scrollArea, () => {
      lastUserScrollMillisecondsRef.current = performance.now();
      keptEntryIdRef.current = null;
    });
    const sizeObserver = new ResizeObserver(() => keepInView(scrollArea, keptEntryIdRef.current));
    sizeObserver.observe(scrollArea);
    return () => {
      stopWatching();
      sizeObserver.disconnect();
    };
  }, [scrollAreaRef]);

  useEffect(() => {
    if (isHeldBack) {
      keptEntryIdRef.current = null;
      return;
    }
    if (rowEntryId === takenUpEntryIdRef.current) {
      return;
    }
    takenUpEntryIdRef.current = rowEntryId;
    const restedMilliseconds = performance.now() - lastUserScrollMillisecondsRef.current;
    keptEntryIdRef.current =
      restedMilliseconds < REST_AFTER_USER_SCROLL_MILLISECONDS ? null : rowEntryId;
    if (scrollAreaRef.current) {
      keepInView(scrollAreaRef.current, keptEntryIdRef.current);
    }
  }, [scrollAreaRef, rowEntryId, isHeldBack]);
}

/** Brings the row with the given id into view, if the list is laid out (not on a hidden screen) and has it. */
function keepInView(scrollArea: HTMLElement, rowEntryId: string | null): void {
  if (rowEntryId === null || !scrollArea.checkVisibility()) {
    return;
  }
  const row = findListEntryElement(scrollArea, rowEntryId);
  if (row) {
    bringToMiddle(scrollArea, row);
  }
}

/**
 * Scrolls the list smoothly so the row shows in its middle, unless the row shows well inside it already.
 * The row's place is where it is laid out in the list, also while a glide still shows it elsewhere.
 */
function bringToMiddle(scrollArea: HTMLElement, row: HTMLElement): void {
  const viewHeightPixels = scrollArea.clientHeight;
  const rowTopPixels = row.offsetTop;
  const rowHeightPixels = row.offsetHeight;
  const marginPixels = Math.min(
    EDGE_MARGIN_PIXELS,
    Math.max(0, (viewHeightPixels - rowHeightPixels) / 4),
  );
  const isWellInView =
    rowTopPixels >= scrollArea.scrollTop + marginPixels &&
    rowTopPixels + rowHeightPixels <= scrollArea.scrollTop + viewHeightPixels - marginPixels;
  if (isWellInView) {
    return;
  }
  scrollArea.scrollTo({
    top: rowTopPixels + rowHeightPixels / 2 - viewHeightPixels / 2,
    behavior: "smooth",
  });
}

/**
 * Calls `onUserScroll` whenever the user scrolls the list: by the wheel or a touch, by the keys that
 * scroll, or by its scroll bar (for as long as the bar is held). Scrolling by the app itself doesn't count.
 * Returns a function that stops watching.
 */
function watchUserScrolling(scrollArea: HTMLElement, onUserScroll: () => void): () => void {
  let isScrollBarHeld = false;
  const watching = new AbortController();
  const listen = <TEvent extends Event>(
    target: EventTarget,
    eventName: string,
    listener: (event: TEvent) => void,
  ) =>
    target.addEventListener(eventName, listener as EventListener, {
      signal: watching.signal,
      passive: true,
    });

  listen(scrollArea, "wheel", onUserScroll);
  listen(scrollArea, "touchmove", onUserScroll);
  listen<KeyboardEvent>(scrollArea, "keydown", (event) => {
    if (SCROLL_KEYS.has(event.key)) {
      onUserScroll();
    }
  });
  // A press on the list itself, not on a row in it, is a press on its scroll bar
  listen<PointerEvent>(scrollArea, "pointerdown", (event) => {
    if (event.target === scrollArea) {
      isScrollBarHeld = true;
      onUserScroll();
    }
  });
  listen(scrollArea, "scroll", () => {
    if (isScrollBarHeld) {
      onUserScroll();
    }
  });
  // The release itself isn't always told after a drag of the bar; a move without a button held is
  listen<PointerEvent>(window, "pointermove", (event) => {
    if (event.buttons === 0) {
      isScrollBarHeld = false;
    }
  });
  listen(window, "pointerup", () => {
    isScrollBarHeld = false;
  });
  return () => watching.abort();
}
