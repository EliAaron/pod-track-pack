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

/** Where a list's drawn entries were laid out after a redraw. */
interface PlacesBefore {
  /** The entries fading out then: once one of them has left, the others glide into their new places. */
  departingIds: readonly string[];
  /** The entries then, in their order. */
  entryIds: readonly string[];
  placesById: ReadonlyMap<string, Point>;
}

/** How a list's entries glide. */
interface GlideOptions {
  /**
   * True to have entries that change places among the others glide to their new places too (e.g. a row
   * that takes another name). The entries' places are then read after every redraw: for short lists.
   */
  followsReordering?: boolean;
}

/**
 * Lets a list's entries glide into their new places once an entry fading out of it (e.g. an episode just
 * hidden) has left, instead of jumping there: while entries fade out, the places of the entries drawn
 * are noted after each redraw; once one of those fading out has left `entries`, each entry drawn at
 * another place starts where it showed and glides to its new place (the motion set's automatic
 * duration). One gliding already goes on from where it shows. Entries leaving without fading out first
 * (e.g. under a filter) leave the others to move at once. With `followsReordering`, entries that change
 * places among the others glide there as well.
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
  { followsReordering = false }: GlideOptions = {},
): void {
  const placesBeforeRef = useRef<PlacesBefore | null>(null);

  // No list of dependencies: runs after every redraw
  useLayoutEffect(() => {
    const content = contentRef.current;
    const placesBefore = placesBeforeRef.current;
    placesBeforeRef.current = null;
    const departingIds = entries.filter(isEntryFadingOut).map(getEntryId);
    const arePlacesNoted = departingIds.length > 0 || followsReordering;
    if (placesBefore === null && !arePlacesNoted) {
      return;
    }
    // A list on a hidden screen isn't laid out: nothing to see move
    if (!content?.checkVisibility()) {
      return;
    }
    const entryIds = entries.map(getEntryId);
    const haveEntriesMoved =
      placesBefore !== null &&
      (hasAnyLeft(placesBefore.departingIds, entryIds) ||
        (followsReordering && hasOrderChanged(placesBefore.entryIds, entryIds)));
    if (placesBefore && haveEntriesMoved) {
      glideFromPlaces(content, placesBefore.placesById);
    }
    if (arePlacesNoted) {
      placesBeforeRef.current = { departingIds, entryIds, placesById: readEntryPlaces(content) };
    }
  });
}

/** True once one of the given entries is no longer among the list's. */
function hasAnyLeft(entryIds: readonly string[], listEntryIds: readonly string[]): boolean {
  const remainingIds = new Set(listEntryIds);
  return entryIds.some((entryId) => !remainingIds.has(entryId));
}

/** True when the entries that are in the list both before and now changed places among themselves. */
function hasOrderChanged(idsBefore: readonly string[], idsNow: readonly string[]): boolean {
  const idsBeforeSet = new Set(idsBefore);
  const idsNowSet = new Set(idsNow);
  const keptIdsBefore = idsBefore.filter((entryId) => idsNowSet.has(entryId));
  const keptIdsNow = idsNow.filter((entryId) => idsBeforeSet.has(entryId));
  return keptIdsBefore.some((entryId, index) => entryId !== keptIdsNow[index]);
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

/** Finds the drawn element of a list's entry by the entry's id; undefined when it isn't drawn. */
export function findListEntryElement(
  content: HTMLElement,
  entryId: string,
): HTMLElement | undefined {
  return findEntryElements(content).find((element) => readEntryId(element) === entryId);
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
