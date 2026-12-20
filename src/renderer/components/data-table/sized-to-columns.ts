import type { CSSProperties } from "react";
import type { Table } from "@tanstack/react-table";

/** Room for the table's border: a pixel on each side. */
const BORDER_PIXELS = 2;

/**
 * The size of a table's scrolling area when it is only as large as it needs: as wide as its columns (at
 * most its place), as tall as its rows (at most its place; when a scroll bar then appears, the columns
 * that narrow make room for it). Another view of the same list (e.g. its tiles) can take the same size,
 * so switching between them moves nothing.
 */
export function createSizedToColumnsStyle<TRow>(table: Table<TRow>): CSSProperties {
  const columnsPixels = table
    .getVisibleLeafColumns()
    .reduce((total, column) => total + column.getSize(), 0);
  return {
    width: columnsPixels + BORDER_PIXELS,
    maxWidth: "100%",
    flex: "0 1 auto",
  };
}
