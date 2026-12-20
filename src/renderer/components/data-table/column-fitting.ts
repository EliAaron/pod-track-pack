import type { RefObject } from "react";
import type { Table } from "@tanstack/react-table";

/** Attribute marking the content of a table cell (or header) that "fit to content" measures. */
export const COLUMN_CONTENT_ATTRIBUTE = "data-column-content";

/**
 * Returns the width the widest content of a column needs, in pixels. Each cell's content element (marked
 * with `COLUMN_CONTENT_ATTRIBUTE`) is briefly allowed to take its natural width and measured.
 */
function measureColumnContentWidth(tableElement: HTMLElement, columnId: string): number {
  const contentElements = tableElement.querySelectorAll<HTMLElement>(
    `[${COLUMN_CONTENT_ATTRIBUTE}="${columnId}"]`,
  );
  let widestPixels = 0;
  for (const contentElement of contentElements) {
    const previousMaxWidth = contentElement.style.maxWidth;
    contentElement.style.maxWidth = "none";
    widestPixels = Math.max(widestPixels, contentElement.offsetWidth);
    contentElement.style.maxWidth = previousMaxWidth;
  }
  return widestPixels;
}

/** Horizontal padding of a cell (both sides), added to its content when a column fits its content. */
const CELL_PADDING_PIXELS = 12;

/**
 * Returns a function that fits a column to its widest content (header and cells shown in the container).
 */
export function useColumnFitting<TRow>(
  table: Table<TRow>,
  containerRef: RefObject<HTMLElement | null>,
): (columnId: string) => void {
  return (columnId: string) => {
    const column = table.getColumn(columnId);
    if (!containerRef.current || !column) {
      return;
    }
    const contentWidth = measureColumnContentWidth(containerRef.current, columnId);
    const { minSize = 40, maxSize = 1000 } = column.columnDef;
    const width = Math.min(maxSize, Math.max(minSize, contentWidth + CELL_PADDING_PIXELS));
    table.setColumnSizing((sizing) => ({ ...sizing, [columnId]: width }));
  };
}
