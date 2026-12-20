import { useEffect, useRef, type KeyboardEvent, type RefObject } from "react";
import type { Row, Table } from "@tanstack/react-table";
import { cn } from "cn";
import { useGlideIntoPlace } from "@/components/glide-into-place";
import { EndNoteRow, PlaceholderRow, type GrowingListEnd } from "@/components/growing-list-end";
import { handleSelectAllKey, type ClickModifiers } from "@/components/list-input";
import { useNearEndWatch } from "@/hooks/use-near-end-watch";
import { useStableCallback } from "@/hooks/use-stable-callback";
import { useColumnFitting } from "./column-fitting";
import {
  createColumnCellStyle,
  createTableWidthStyle,
  type ColumnLayout,
  type TableFitting,
} from "./column-layout";
import { MemoizedDataTableRow } from "./data-table-row";
import { createPinnedEdgeClassName } from "./pinned-edge-style";
import { createSizedToColumnsStyle } from "./sized-to-columns";
import { handleTableArrowKey } from "./table-arrow-keys";
import { TableHeaderCell } from "./table-header-cell";
import { useColumnLayout } from "./use-column-layout";
import { useVirtualRows } from "./use-virtual-rows";

/** Attribute on the scrolling area while it is scrolled sideways (pinned columns then cast a shadow). */
const SCROLLED_SIDEWAYS_ATTRIBUTE = "data-scrolled-sideways";

/** Props of `DataTable`. */
interface DataTableProps<TRow> {
  table: Table<TRow>;
  fitting: TableFitting;
  /** True for a selected row (drawn highlighted). */
  isRowSelected?: (rowId: string) => boolean;
  /**
   * The row the Up and Down keys move from (e.g. the last clicked one); without one, Down goes to the
   * first row and Up to the last.
   */
  activeRowId?: string | null;
  /**
   * A click on a row, outside its own buttons and boxes; also a move to a row with Up or Down (unless
   * `onMoveToRow` is given).
   */
  onRowClick?: (rowId: string, modifiers: ClickModifiers) => void;
  /** A double click on a row, outside its own buttons and boxes. */
  onRowDoubleClick?: (rowId: string) => void;
  /**
   * True for a row fading out, about to leave the list (e.g. an entry found gone); once it has left, the
   * rows after it glide into their new places.
   */
  isRowFadingOut?: (row: TRow) => boolean;
  /**
   * A move to a row with Up or Down, where it differs from a click (e.g. a picker, whose list stays open
   * while the keys choose, and closes on a click).
   */
  onMoveToRow?: (rowId: string) => void;
  /** Ctrl+A in the table (outside its text boxes): selects all its rows. Leave out for one-row lists. */
  onSelectAll?: () => void;
  /**
   * Makes the table only as wide as its columns (narrowing them only when its area is narrower) and as
   * tall as its rows (scrolling when its area is lower), instead of filling its area.
   */
  isSizedToColumns?: boolean;
  /**
   * Classes for the table's scrolling area, e.g. no frame in a picker. Its pinned cells take the page's
   * background, unless `--data-table-background` says another (e.g. a drop-down's).
   */
  className?: string;
  /**
   * For a list that grows as more loads: placeholder rows after the rows, a note under them while it
   * waits for the user, and a call as the end nears.
   */
  growingEnd?: GrowingListEnd;
}

/**
 * A table of the app's lists (TanStack Table): a header row whose titles sort and
 * whose borders resize (double-click fits the content), and the rows. The left columns are pinned and stay
 * in view while the others scroll sideways under them; the table fits its area by narrowing some columns
 * first, and its last pinned column stretches to fill the rest. Once clicked, Up and Down move to the
 * previous or next row (as a click on it would), Shift+Up and Shift+Down extend the selection (as a
 * Shift-click would), Ctrl+Up and Ctrl+Down scroll, and Ctrl+A selects all rows (where several can be).
 */
export function DataTable<TRow>({
  table,
  fitting,
  isRowSelected = () => false,
  activeRowId = null,
  onRowClick,
  onRowDoubleClick,
  isRowFadingOut = () => false,
  onMoveToRow,
  onSelectAll,
  isSizedToColumns = false,
  className,
  growingEnd,
}: DataTableProps<TRow>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const layout = useColumnLayout(table, containerRef, fitting);
  const fitColumnToContent = useColumnFitting(table, containerRef);
  useSidewaysScrollMarker(containerRef);
  useNearEndWatch(containerRef, growingEnd?.onNearEnd, growingEnd?.recheckKey);

  return (
    <div
      ref={containerRef}
      // Focusable, so it receives the keys once a row is clicked (no outline: the selected row shows it)
      tabIndex={0}
      onKeyDown={(event) =>
        handleTableKey(event, { table, activeRowId, onRowClick, onMoveToRow, onSelectAll })
      }
      className={cn(
        "group/table min-h-0 flex-1 overflow-auto rounded-lg border border-white/10 outline-none [--data-table-background:var(--background)]",
        // Rows leaving move the others (which glide), never the scroll position (see `useGlideIntoPlace`)
        "[overflow-anchor:none]",
        className,
      )}
      style={isSizedToColumns ? createSizedToColumnsStyle(table) : undefined}
    >
      <table className="table-fixed border-collapse text-sm" style={createTableWidthStyle(layout)}>
        <DataTableHeader table={table} layout={layout} onFitToContent={fitColumnToContent} />
        <DataTableBody
          table={table}
          layout={layout}
          containerRef={containerRef}
          isRowSelected={isRowSelected}
          isRowFadingOut={isRowFadingOut}
          onRowClick={onRowClick}
          onRowDoubleClick={onRowDoubleClick}
          growingEnd={growingEnd}
        />
      </table>
    </div>
  );
}

/** What the table's keys work on. */
type TableKeyOptions<TRow> = Pick<
  DataTableProps<TRow>,
  "table" | "activeRowId" | "onRowClick" | "onMoveToRow" | "onSelectAll"
>;

/**
 * Handles a key pressed in the table: Ctrl+A selects all rows (where several can be), and the arrow keys
 * move between the rows or scroll (see `handleTableArrowKey`).
 */
function handleTableKey<TRow>(
  event: KeyboardEvent<HTMLElement>,
  { table, activeRowId = null, onRowClick, onMoveToRow, onSelectAll }: TableKeyOptions<TRow>,
): void {
  if (handleSelectAllKey(event, onSelectAll)) {
    return;
  }
  handleTableArrowKey(event, {
    shownRowIds: table.getRowModel().rows.map((row) => row.id),
    activeRowId,
    onMoveToRow: (rowId, extendsSelection) =>
      onMoveToRow
        ? onMoveToRow(rowId)
        : onRowClick?.(rowId, { ctrlKey: false, shiftKey: extendsSelection }),
  });
}

interface DataTableBodyProps<TRow> extends Pick<
  DataTableProps<TRow>,
  "table" | "onRowClick" | "onRowDoubleClick"
> {
  layout: ColumnLayout;
  /** The table's scrolling area. */
  containerRef: RefObject<HTMLElement | null>;
  isRowSelected: (rowId: string) => boolean;
  isRowFadingOut: (row: TRow) => boolean;
  /**
   * For a list that grows as more loads: placeholder rows after the rows, or its end note (see
   * `GrowingListEnd`).
   */
  growingEnd: GrowingListEnd | undefined;
}

/**
 * The rows. A long table draws only the rows near the view (see `useVirtualRows`); empty rows of their
 * height stand in for the rest. Placeholder rows follow for entries on their way, or a growing list's end
 * note while it waits for the user. Once a row fading out has left, the rows after it glide into their
 * new places (see `useGlideIntoPlace`).
 */
function DataTableBody<TRow>({
  table,
  layout,
  containerRef,
  isRowSelected,
  isRowFadingOut,
  onRowClick,
  onRowDoubleClick,
  growingEnd,
}: DataTableBodyProps<TRow>) {
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const rows = table.getRowModel().rows;
  const virtualRows = useVirtualRows(containerRef, rows.length, growingEnd !== undefined);
  useGlideIntoPlace(bodyRef, rows, getRowId, (row) => isRowFadingOut(row.original));
  // The same functions on every redraw, so memoized rows don't redraw just because the table did
  const handleRowClick = useStableCallback((rowId: string, modifiers: ClickModifiers) =>
    onRowClick?.(rowId, modifiers),
  );
  const handleRowDoubleClick = useStableCallback((rowId: string) => onRowDoubleClick?.(rowId));

  return (
    <tbody ref={bodyRef}>
      <SpaceRow heightPixels={virtualRows.spaceBeforePixels} />
      {rows.slice(virtualRows.startIndex, virtualRows.endIndex).map((row, offset) => (
        <MemoizedDataTableRow
          key={row.id}
          row={row}
          rowIndex={virtualRows.startIndex + offset}
          layout={layout}
          isSelected={isRowSelected(row.id)}
          isFadingOut={isRowFadingOut(row.original)}
          onClick={handleRowClick}
          onDoubleClick={handleRowDoubleClick}
          measureRef={virtualRows.measureRow}
        />
      ))}
      <SpaceRow heightPixels={virtualRows.spaceAfterPixels} />
      {growingEnd && (
        <GrowingEndRows
          growingEnd={growingEnd}
          rowCount={rows.length}
          columnCount={table.getVisibleLeafColumns().length}
        />
      )}
    </tbody>
  );
}

function getRowId<TRow>(row: Row<TRow>): string {
  return row.id;
}

/** Props of `GrowingEndRows`. */
interface GrowingEndRowsProps {
  growingEnd: GrowingListEnd;
  /** How many rows the table has (the placeholders are keyed by their places after them). */
  rowCount: number;
  columnCount: number;
}

/** The rows at a growing table's end: placeholders while more is on its way, or its end note. */
function GrowingEndRows({ growingEnd, rowCount, columnCount }: GrowingEndRowsProps) {
  return (
    <>
      {Array.from({ length: growingEnd.placeholderRows }, (_, index) => (
        // Keyed by place: a placeholder stays the same element while those before it turn into rows
        <PlaceholderRow
          key={`placeholder-${rowCount + index}`}
          columnCount={columnCount}
          fade={growingEnd.placeholderFade}
          isFirst={index === 0}
        />
      ))}
      {growingEnd.endNote && (
        <EndNoteRow columnCount={columnCount}>{growingEnd.endNote}</EndNoteRow>
      )}
    </>
  );
}

/** An empty row standing in for rows not drawn (nothing when there are none). */
function SpaceRow({ heightPixels }: { heightPixels: number }) {
  return heightPixels > 0 ? <tr aria-hidden style={{ height: heightPixels }} /> : null;
}

interface DataTableHeaderProps<TRow> {
  table: Table<TRow>;
  layout: ColumnLayout;
  onFitToContent: (columnId: string) => void;
}

/** The header row, which stays at the top while the rows scroll. */
function DataTableHeader<TRow>({ table, layout, onFitToContent }: DataTableHeaderProps<TRow>) {
  return (
    <thead className="sticky top-0 z-10 bg-neutral-900">
      {table.getHeaderGroups().map((headerGroup) => (
        <tr key={headerGroup.id}>
          {headerGroup.headers.map((header) => (
            <TableHeaderCell
              key={header.id}
              header={header}
              onFitToContent={onFitToContent}
              style={createColumnCellStyle(layout, header.column.id)}
              className={createPinnedEdgeClassName(layout, header.column.id)}
            />
          ))}
        </tr>
      ))}
    </thead>
  );
}

/** Marks the scrolling area while it is scrolled sideways, without redrawing the table. */
function useSidewaysScrollMarker(containerRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return undefined;
    }
    const markScrollState = () =>
      container.setAttribute(SCROLLED_SIDEWAYS_ATTRIBUTE, String(container.scrollLeft > 0));
    // A new table starts unscrolled; reading its scroll position now would make the browser lay out the
    // whole page at once, in the middle of building it
    container.setAttribute(SCROLLED_SIDEWAYS_ATTRIBUTE, "false");
    container.addEventListener("scroll", markScrollState, { passive: true });
    return () => container.removeEventListener("scroll", markScrollState);
  }, [containerRef]);
}
