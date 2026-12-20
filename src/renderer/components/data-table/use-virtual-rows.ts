import { useRef, type RefObject } from "react";
import { measureElement, useVirtualizer } from "@tanstack/react-virtual";
import { ROW_INDEX_ATTRIBUTE } from "./table-arrow-keys";

/** Tables with more rows than this draw only the rows in view and some around them. */
const VIRTUAL_ROWS_THRESHOLD = 60;

/** Rows drawn beyond each edge of the view, so scrolling finds rows already drawn. */
const OVERSCAN_ROWS = 15;

/**
 * Row height assumed until a drawn row has been measured, and view height until the table is measured.
 */
const ESTIMATED_ROW_PIXELS = 40;
const ESTIMATED_VIEW_PIXELS = 1000;

/** Which rows a table draws, and the empty space standing in for the others. */
interface VirtualRows {
  /** Index of the first row drawn, and one past the last. */
  startIndex: number;
  endIndex: number;
  /** Height of the empty space before and after the drawn rows. */
  spaceBeforePixels: number;
  spaceAfterPixels: number;
  /** Measures a drawn row (given as its `ref`; it carries its index in `data-row-index`). */
  measureRow?: (row: HTMLTableRowElement | null) => void;
}

/**
 * Returns which rows of a long table to draw: the ones in view of its scrolling area and some around
 * them (TanStack Virtual's virtualizer), so a table of hundreds of rows
 * appears (and its tab switches) as quickly as a short one. The rows left out are replaced by empty space
 * of their height, so the scroll bar stays right: all rows are as high as each other, so the rows not
 * drawn yet take the height of the last one measured. Short tables draw every row, except a table that
 * grows as more loads (`isGrowing`): it draws this way from its first row, so it never changes its way of
 * drawing (and its scroll position) while it is scrolled through.
 */
export function useVirtualRows(
  containerRef: RefObject<HTMLElement | null>,
  rowCount: number,
  isGrowing = false,
): VirtualRows {
  const isVirtual = isGrowing || rowCount > VIRTUAL_ROWS_THRESHOLD;
  const rowHeightPixelsRef = useRef(ESTIMATED_ROW_PIXELS);
  // The React Compiler (not used by this app) can't optimize TanStack Virtual; nothing to fix here
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer<HTMLElement, HTMLTableRowElement>({
    enabled: isVirtual,
    count: rowCount,
    getScrollElement: () => containerRef.current,
    estimateSize: () => rowHeightPixelsRef.current,
    measureElement: (row, entry, virtualizer) => {
      rowHeightPixelsRef.current = measureElement(row, entry, virtualizer);
      return rowHeightPixelsRef.current;
    },
    // So the first drawing already has its rows, before the scrolling area is measured
    initialRect: { width: 0, height: ESTIMATED_VIEW_PIXELS },
    overscan: OVERSCAN_ROWS,
    indexAttribute: ROW_INDEX_ATTRIBUTE,
  });

  const drawnRows = virtualizer.getVirtualItems();
  const firstRow = drawnRows[0];
  const lastRow = drawnRows.at(-1);
  if (!isVirtual || !firstRow || !lastRow) {
    return { startIndex: 0, endIndex: rowCount, spaceBeforePixels: 0, spaceAfterPixels: 0 };
  }
  return {
    startIndex: firstRow.index,
    endIndex: lastRow.index + 1,
    spaceBeforePixels: firstRow.start,
    spaceAfterPixels: virtualizer.getTotalSize() - lastRow.end,
    measureRow: virtualizer.measureElement,
  };
}
