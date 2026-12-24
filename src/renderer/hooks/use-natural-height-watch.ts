import { useLayoutEffect, type RefObject } from "react";

/** The elements that make up a box's height when nothing limits it. */
interface NaturalHeightParts {
  /** The box itself: its borders count. */
  boxRef: RefObject<HTMLElement | null>;
  /** The part that never scrolls, e.g. the box's heading. */
  fixedPartRef: RefObject<HTMLElement | null>;
  /** The element that holds all of what scrolls, inside the box's scrolling area. */
  scrolledContentRef: RefObject<HTMLElement | null>;
}

/**
 * Tells how tall a box with a fixed part and a scrolling area is when nothing limits it (its fixed part,
 * all of what scrolls, and its borders), now and whenever that changes. The first time is before the box's
 * first picture. Nothing is told while the box isn't laid out (e.g. on a hidden screen).
 *
 * @param onHeightChange Called with the height in pixels; the same function between redraws. Nothing is
 *   measured when it isn't given.
 */
export function useNaturalHeightWatch(
  { boxRef, fixedPartRef, scrolledContentRef }: NaturalHeightParts,
  onHeightChange: ((heightPixels: number) => void) | undefined,
): void {
  useLayoutEffect(() => {
    const box = boxRef.current;
    const fixedPart = fixedPartRef.current;
    const scrolledContent = scrolledContentRef.current;
    if (!onHeightChange || !box || !fixedPart || !scrolledContent) {
      return undefined;
    }
    const tellHeight = () => {
      if (box.checkVisibility()) {
        const bordersPixels = box.offsetHeight - box.clientHeight;
        onHeightChange(fixedPart.offsetHeight + scrolledContent.offsetHeight + bordersPixels);
      }
    };
    tellHeight();
    const observer = new ResizeObserver(tellHeight);
    observer.observe(fixedPart);
    observer.observe(scrolledContent);
    return () => observer.disconnect();
  }, [boxRef, fixedPartRef, scrolledContentRef, onHeightChange]);
}
