import { useMemo } from "react";
import {
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Table,
} from "@tanstack/react-table";
import type { TableLayoutControl } from "./table-layout";

/** Options of `useDataTable`. */
interface DataTableOptions<TRow> {
  /** The rows to show (already filtered); keep the same list between redraws unless it changes. */
  rows: readonly TRow[];
  /** The columns, made once (e.g. a module-level constant). */
  columns: ColumnDef<TRow>[];
  /** The id of a row's entry, e.g. an episode's id. */
  getRowId: (row: TRow) => string;
  /** The remembered widths and sort (see `useTableLayout`). */
  layout: TableLayoutControl;
  /** False for a list that stays in the order of its rows: no column sorts it then. */
  isSortable?: boolean;
}

/**
 * Creates a table for `DataTable` (TanStack Table's `useReactTable`): sorted by one column the user
 * chooses, with resizable columns, both kept in the given layout. Keep its inputs the same objects
 * between redraws unless their content changes, as the table recalculates its rows whenever they change.
 */
export function useDataTable<TRow>({
  rows,
  columns,
  getRowId,
  layout,
  isSortable = true,
}: DataTableOptions<TRow>): Table<TRow> {
  // A remembered sort by a column the table no longer has (e.g. one removed in a newer version) is left out
  const sorting = useMemo(
    () => layout.sorting.filter((sort) => columns.some((column) => column.id === sort.id)),
    [layout.sorting, columns],
  );

  // The React Compiler (not used by this app) can't optimize TanStack Table; nothing to fix here
  // eslint-disable-next-line react-hooks/incompatible-library
  return useReactTable({
    data: rows as TRow[],
    columns,
    getRowId,
    state: { sorting, columnSizing: layout.columnSizing },
    onSortingChange: (updater) =>
      layout.changeSorting(typeof updater === "function" ? updater(sorting) : updater),
    onColumnSizingChange: layout.changeColumnSizing,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    columnResizeMode: "onChange",
    enableSorting: isSortable,
    enableMultiSort: false,
    enableSortingRemoval: false,
    sortDescFirst: false,
    // The table has no pages, so nothing needs resetting when its rows change
    autoResetAll: false,
  });
}
