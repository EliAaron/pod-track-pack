import { useMemo, type RefObject } from "react";
import type { Table } from "@tanstack/react-table";
import { useElementSize } from "@/hooks/use-element-size";
import { layOutColumns, type ColumnLayout, type TableFitting } from "./column-layout";

/** Fits the columns to the scrolling area's width (see `layOutColumns`), again whenever it changes. */
export function useColumnLayout<TRow>(
  table: Table<TRow>,
  containerRef: RefObject<HTMLElement | null>,
  fitting: TableFitting,
): ColumnLayout {
  const { width: availablePixels } = useElementSize(containerRef);
  const columnSizing = table.getState().columnSizing;
  const columns = table.getVisibleLeafColumns().map((column) => ({
    columnId: column.id,
    sizePixels: column.getSize(),
    isUserSized: column.id in columnSizing,
  }));
  // Compared as one text, so the layout is made again only when a width really changes
  const columnsKey = columns.map((column) => `${column.columnId}:${column.sizePixels}`).join("|");
  return useMemo(
    () => layOutColumns(columns, availablePixels, fitting),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [columnsKey, availablePixels, fitting],
  );
}
