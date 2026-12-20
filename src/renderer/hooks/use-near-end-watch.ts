import { useEffect, type RefObject } from "react";
import { useStableCallback } from "./use-stable-callback";

/** How near the end of the content counts as near: within this many heights of the view below what shows. */
const NEAR_END_VIEW_HEIGHTS = 1;

/**
 * Marks the element where a scrolling area's own content ends for `useNearEndWatch`: what comes from it
 * on (e.g. a busy area of placeholders after a list's entries) doesn't count as content.
 */
export const CONTENT_END_ATTRIBUTE = "data-content-end";

/**
 * Calls `onNearEnd` while the end of a scrolling area's content is near (within about a view's height
 * below what shows), or its content doesn't fill it: as it scrolls, as it or its content changes size,
 * and whenever `recheckKey` changes (e.g. once more can be loaded). The content ends at the element
 * marked with `CONTENT_END_ATTRIBUTE`, if one is drawn, so placeholders that come and go after it don't
 * move the end (which would load more as they go, and bring them back). `isScrollingDown` tells a call
 * made as the area scrolled down (the user going on through the list) from the others, among them the
 * area scrolling up by itself as its content shrinks. For lists that load more as they are scrolled, like
 * the feeds of video and picture sites. Nothing while `onNearEnd` is undefined.
 */
export function useNearEndWatch(
  scrollAreaRef: RefObject<HTMLElement | null>,
  onNearEnd: ((isScrollingDown: boolean) => void) | undefined,
  recheckKey: unknown,
): void {
  const callNearEnd = useStableCallback((isScrollingDown: boolean) => onNearEnd?.(isScrollingDown));
  const isWatching = onNearEnd !== undefined;

  useEffect(() => {
    const scrollArea = scrollAreaRef.current;
    if (!scrollArea || !isWatching) {
      return undefined;
    }
    let lastScrollTop = scrollArea.scrollTop;
    const check = (isScrollingDown: boolean) => {
      const viewHeight = scrollArea.clientHeight;
      const distanceToEnd = measureContentEnd(scrollArea) - scrollArea.scrollTop - viewHeight;
      if (viewHeight > 0 && distanceToEnd <= viewHeight * NEAR_END_VIEW_HEIGHTS) {
        callNearEnd(isScrollingDown);
      }
    };
    const handleScroll = () => {
      const isScrollingDown = scrollArea.scrollTop > lastScrollTop;
      lastScrollTop = scrollArea.scrollTop;
      check(isScrollingDown);
    };
    const observer = new ResizeObserver(() => check(false));
    observer.observe(scrollArea);
    for (const content of scrollArea.children) {
      observer.observe(content);
    }
    scrollArea.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      observer.disconnect();
      scrollArea.removeEventListener("scroll", handleScroll);
    };
  }, [scrollAreaRef, isWatching, callNearEnd, recheckKey]);
}

/**
 * How far down a scrolling area's content its own content ends (see `CONTENT_END_ATTRIBUTE`); without a
 * marked end drawn (e.g. a long list's end not drawn, far below the view), all of its content counts.
 */
function measureContentEnd(scrollArea: HTMLElement): number {
  const contentEnd = scrollArea.querySelector(`[${CONTENT_END_ATTRIBUTE}]`);
  if (!contentEnd) {
    return scrollArea.scrollHeight;
  }
  return (
    contentEnd.getBoundingClientRect().top -
    scrollArea.getBoundingClientRect().top +
    scrollArea.scrollTop
  );
}
