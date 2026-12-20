import { useEffect, useLayoutEffect, useState, type RefObject } from "react";

/** Width and height of an element, in pixels. */
interface ElementSize {
  width: number;
  height: number;
}

const NOT_MEASURED: ElementSize = { width: 0, height: 0 };

/** Returns an element's size, kept up to date as it changes (0 × 0 until it has been measured). */
export function useElementSize(elementRef: RefObject<HTMLElement | null>): ElementSize {
  const [size, setSize] = useState(NOT_MEASURED);

  useEffect(() => {
    const element = elementRef.current;
    return element ? observeElementSize(element, setSize) : undefined;
  }, [elementRef]);

  return size;
}

/**
 * Returns an element's size like `useElementSize`, measured before the element's first picture too: for
 * what must be right from the first frame on (the component then draws twice as it appears).
 */
export function useElementSizeFromFirstPicture(
  elementRef: RefObject<HTMLElement | null>,
): ElementSize {
  const [size, setSize] = useState(NOT_MEASURED);

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) {
      return undefined;
    }
    setSize({ width: element.clientWidth, height: element.clientHeight });
    return observeElementSize(element, setSize);
  }, [elementRef]);

  return size;
}

/** Reports an element's size whenever it changes; returns a function that stops reporting. */
function observeElementSize(
  element: HTMLElement,
  onSizeChange: (size: ElementSize) => void,
): () => void {
  const observer = new ResizeObserver(([entry]) => {
    if (entry) {
      onSizeChange({ width: entry.contentRect.width, height: entry.contentRect.height });
    }
  });
  observer.observe(element);
  return () => observer.disconnect();
}
