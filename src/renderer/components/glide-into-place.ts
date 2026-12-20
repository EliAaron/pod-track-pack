import { useLayoutEffect, useRef, type RefObject } from "react";
import { MOTION_EASING_CSS, MOTION_MILLISECONDS } from "@shared/motion/motion";

/** Attribute on each drawn entry of a list: the entry's id, by which its place is followed. */
export const LIST_ENTRY_ID_ATTRIBUTE = "data-list-entry-id";

/** The id of an entry's glide among its animations (a Web Animation's `id`). */
const GLIDE_ANIMATION_ID = "glide-into-place";

/** A move shorter than this, both across and down, isn't worth a glide. */
const SMALLEST_GLIDE_PIXELS = 1;

/** A place in a list's content (from its top left corner), or a move. */
interface Point {
  x: number;
  y: number;
}

/** Where a list's drawn entries were laid out while some of its entries faded out. */
interface PlacesBeforeDeparture {
  /** The entries fading out then: once one of them has left, the others glide into their new places. */
  departingIds: readonly string[];
  placesById: ReadonlyMap<string, Point>;
}

/**
 * Lets a list's entries glide into their new places once an entry fading out of it (e.g. an episode just
 * hidden) has left, instead of jumping there: while entries fade out, the places of the entries drawn
 * are noted after each redraw; once one of those fading out has left `entries`, each entry drawn at
 * another place starts where it showed and glides to its new place (the motion set's automatic
 * duration). One gliding already goes on from where it shows. Entries leaving without fading out first
 * (e.g. under a filter) leave the others to move at once.
 *
 * Each drawn entry's element carries its entry's id (`LIST_ENTRY_ID_ATTRIBUTE`); places are read in
 * `contentRef`'s element, which scrolls with the entries, so scrolling doesn't count as a move (the list's
 * scrolling area shouldn't move its scroll position to hold what is in view either: `overflow-anchor:
 * none`).
 */
export function useGlideIntoPlace<TEntry>(
  contentRef: RefObject<HTMLElement | null>,
  entries: readonly TEntry[],
  getEntryId: (entry: TEntry) => string,
  isEntryFadingOut: (entry: TEntry) => boolean,
): void {
  const placesBeforeRef = useRef<PlacesBeforeDeparture | null>(null);

  // No list of dependencies: runs after every redraw
  useLayoutEffect(() => {
    const content = contentRef.current;
    const placesBefore = placesBeforeRef.current;
    placesBeforeRef.current = null;
    // A list on a hidden screen isn't laid out: nothing to see move
    if (!content?.checkVisibility()) {
      return;
    }
    if (placesBefore && hasAnyLeft(placesBefore.departingIds, entries, getEntryId)) {
      glideFromPlaces(content, placesBefore.placesById);
    }
    const departingIds = entries.filter(isEntryFadingOut).map(getEntryId);
    if (departingIds.length > 0) {
      placesBeforeRef.current = { departingIds, placesById: readEntryPlaces(content) };
    }
  });
}

/** True once one of the given entries is no longer in the list. */
function hasAnyLeft<TEntry>(
  entryIds: readonly string[],
  entries: readonly TEntry[],
  getEntryId: (entry: TEntry) => string,
): boolean {
  const remainingIds = new Set(entries.map(getEntryId));
  return entryIds.some((entryId) => !remainingIds.has(entryId));
}

/** Where the drawn entries are laid out, by id: where they show, less what a glide moves them by. */
function readEntryPlaces(content: HTMLElement): Map<string, Point> {
  const contentBox = content.getBoundingClientRect();
  return new Map(
    findEntryElements(content).map((element) => [
      readEntryId(element),
      subtractPoints(readShownPlace(element, contentBox), readGlideOffset(element)),
    ]),
  );
}

/**
 * Starts a glide for each drawn entry now laid out elsewhere than noted: from where it showed to its new
 * place. Glides under way are stopped first, so the new places are read without them (all read, then all
 * changed, then all read again: the browser lays the page out once for all of them).
 */
function glideFromPlaces(content: HTMLElement, placesBefore: ReadonlyMap<string, Point>): void {
  const movedEntries = findEntryElements(content).flatMap((element) => {
    const placeBefore = placesBefore.get(readEntryId(element));
    return placeBefore
      ? [{ element, shownBefore: addPoints(placeBefore, readGlideOffset(element)) }]
      : [];
  });
  for (const { element } of movedEntries) {
    findGlide(element)?.cancel();
  }
  const contentBox = content.getBoundingClientRect();
  for (const { element, shownBefore } of movedEntries) {
    const move = subtractPoints(shownBefore, readShownPlace(element, contentBox));
    if (Math.abs(move.x) >= SMALLEST_GLIDE_PIXELS || Math.abs(move.y) >= SMALLEST_GLIDE_PIXELS) {
      startGlide(element, move);
    }
  }
}

/** Shows the element moved by `offset` from its place, and glides it back to its place. */
function startGlide(element: HTMLElement, offset: Point): void {
  element.animate(
    [{ transform: `translate(${offset.x}px, ${offset.y}px)` }, { transform: "none" }],
    { id: GLIDE_ANIMATION_ID, duration: MOTION_MILLISECONDS.automatic, easing: MOTION_EASING_CSS },
  );
}

/** How far the element's glide under way moves it from its place now (nothing without one). */
function readGlideOffset(element: HTMLElement): Point {
  if (!findGlide(element)) {
    return { x: 0, y: 0 };
  }
  const transform = new DOMMatrixReadOnly(getComputedStyle(element).transform);
  return { x: transform.m41, y: transform.m42 };
}

/** The element's glide under way, if any (a finished one is no longer among its animations). */
function findGlide(element: HTMLElement): Animation | undefined {
  return element.getAnimations().find((animation) => animation.id === GLIDE_ANIMATION_ID);
}

/** The drawn entries' elements. */
function findEntryElements(content: HTMLElement): HTMLElement[] {
  return [...content.querySelectorAll<HTMLElement>(`[${LIST_ENTRY_ID_ATTRIBUTE}]`)];
}

function readEntryId(element: HTMLElement): string {
  return element.getAttribute(LIST_ENTRY_ID_ATTRIBUTE) ?? "";
}

/** Where the element shows, from the top left corner of the content (`contentBox`). */
function readShownPlace(element: HTMLElement, contentBox: DOMRect): Point {
  const box = element.getBoundingClientRect();
  return { x: box.left - contentBox.left, y: box.top - contentBox.top };
}

function addPoints(first: Point, second: Point): Point {
  return { x: first.x + second.x, y: first.y + second.y };
}

function subtractPoints(first: Point, second: Point): Point {
  return { x: first.x - second.x, y: first.y - second.y };
}
