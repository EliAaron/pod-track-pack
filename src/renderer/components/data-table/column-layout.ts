import type { CSSProperties } from "react";

/** How a data table fits its area: which columns stay in view, and which give up width first. */
export interface TableFitting {
  /**
   * Columns pinned on the left, in order, that never scroll away sideways. The last one also stretches
   * to take the room the others leave, so the table fills its area.
   */
  pinnedColumnIds: readonly string[];
  /**
   * Columns that narrow (in this order, each down to its minimum) while the table is wider than its area,
   * unless the user has set their width.
   */
  shrinkingColumns: readonly { columnId: string; minimumPixels: number }[];
}

/** A column as the fitting sees it. */
interface ColumnToFit {
  columnId: string;
  sizePixels: number;
  /** True when the user set this column's width (it is then never narrowed). */
  isUserSized: boolean;
}

/** Where each column goes and how wide it is. */
export interface ColumnLayout {
  /** Width of each column; for the stretching column, the least it gets. */
  widthsPixels: ReadonlyMap<string, number>;
  /** The table's least width (it is at least as wide as its area too). */
  tableMinimumWidthPixels: number;
  /** Distance of each pinned column from the table's left edge. */
  pinnedLeftPixels: ReadonlyMap<string, number>;
  stretchingColumnId: string | undefined;
  /** The last pinned column, which casts a soft shadow while other columns scroll under it. */
  lastPinnedColumnId: string | undefined;
}

/**
 * Fits a table's columns into the available width: the shrinking columns give up width in turn, down
 * to their minimums, until the table fits (sideways scrolling remains only when even that is too wide).
 */
export function layOutColumns(
  columns: readonly ColumnToFit[],
  availablePixels: number,
  fitting: TableFitting,
): ColumnLayout {
  const widths = new Map(columns.map((column) => [column.columnId, column.sizePixels]));
  let overflowPixels = sumOf(widths.values()) - availablePixels;
  for (const { columnId, minimumPixels } of fitting.shrinkingColumns) {
    const column = columns.find((candidate) => candidate.columnId === columnId);
    const width = widths.get(columnId);
    if (overflowPixels <= 0 || !column || column.isUserSized || width === undefined) {
      continue;
    }
    const givenUpPixels = Math.min(overflowPixels, Math.max(0, width - minimumPixels));
    widths.set(columnId, width - givenUpPixels);
    overflowPixels -= givenUpPixels;
  }
  return {
    widthsPixels: widths,
    tableMinimumWidthPixels: sumOf(widths.values()),
    pinnedLeftPixels: measurePinnedOffsets(fitting.pinnedColumnIds, widths),
    stretchingColumnId: fitting.pinnedColumnIds.at(-1),
    lastPinnedColumnId: fitting.pinnedColumnIds.at(-1),
  };
}

/** The table's width: its least width, or its whole area when that is wider. */
export function createTableWidthStyle(layout: ColumnLayout): CSSProperties {
  return { width: `max(${layout.tableMinimumWidthPixels}px, 100%)` };
}

/**
 * The position and width of a column's header and cells: pinned ones stay at their place on the left
 * while the rest scrolls; the stretching column gets no width, so the browser gives it the room the
 * others leave (in a fixed-layout table).
 */
export function createColumnCellStyle(layout: ColumnLayout, columnId: string): CSSProperties {
  const leftPixels = layout.pinnedLeftPixels.get(columnId);
  const width =
    columnId === layout.stretchingColumnId ? undefined : layout.widthsPixels.get(columnId);
  // Pinned cells are drawn above the cells that scroll under them
  return leftPixels === undefined
    ? { width }
    : { width, position: "sticky", left: leftPixels, zIndex: 2 };
}

/** Returns true if the column stays in view while the others scroll sideways. */
export function isPinnedColumn(layout: ColumnLayout, columnId: string): boolean {
  return layout.pinnedLeftPixels.has(columnId);
}

function measurePinnedOffsets(
  pinnedColumnIds: readonly string[],
  widths: ReadonlyMap<string, number>,
): Map<string, number> {
  const offsets = new Map<string, number>();
  let leftPixels = 0;
  for (const columnId of pinnedColumnIds) {
    offsets.set(columnId, leftPixels);
    leftPixels += widths.get(columnId) ?? 0;
  }
  return offsets;
}

function sumOf(values: Iterable<number>): number {
  let total = 0;
  for (const value of values) {
    total += value;
  }
  return total;
}
