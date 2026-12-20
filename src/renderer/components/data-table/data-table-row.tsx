import { memo, type MouseEvent } from "react";
import { flexRender, type Cell, type Row } from "@tanstack/react-table";
import { cn } from "cn";
import { LIST_ENTRY_ID_ATTRIBUTE } from "@/components/glide-into-place";
import { ListEntrySelectedContext } from "@/components/list-entry-selection";
import { isOnInteractiveElement, type ClickModifiers } from "@/components/list-input";
import { COLUMN_CONTENT_ATTRIBUTE } from "./column-fitting";
import { createColumnCellStyle, isPinnedColumn, type ColumnLayout } from "./column-layout";
import { createPinnedEdgeClassName } from "./pinned-edge-style";
import { ROW_INDEX_ATTRIBUTE } from "./table-arrow-keys";

/** Props of `DataTableRow`. */
interface DataTableRowProps<TRow> {
  row: Row<TRow>;
  /** The row's place in the table's order (also when only some rows are drawn). */
  rowIndex: number;
  layout: ColumnLayout;
  isSelected: boolean;
  /** True while the row fades out, about to leave the list. */
  isFadingOut: boolean;
  onClick?: (rowId: string, modifiers: ClickModifiers) => void;
  onDoubleClick?: (rowId: string) => void;
  /** Measures the drawn row, in a long table (see `useVirtualRows`). */
  measureRef?: (row: HTMLTableRowElement | null) => void;
}

/** One row; clicks outside its own buttons and boxes go to the table's handlers. */
function DataTableRow<TRow>({
  row,
  rowIndex,
  layout,
  isSelected,
  isFadingOut,
  onClick,
  onDoubleClick,
  measureRef,
}: DataTableRowProps<TRow>) {
  const isOnRowItself = (event: MouseEvent) => !isOnInteractiveElement(event);

  return (
    <tr
      ref={measureRef}
      {...{ [ROW_INDEX_ATTRIBUTE]: rowIndex, [LIST_ENTRY_ID_ATTRIBUTE]: row.id }}
      onClick={(event) => {
        if (isOnRowItself(event)) {
          onClick?.(row.id, { ctrlKey: event.ctrlKey, shiftKey: event.shiftKey });
        }
      }}
      onDoubleClick={(event) => {
        if (isOnRowItself(event)) {
          onDoubleClick?.(row.id);
        }
      }}
      className={cn(
        // No text selection: a double click previews instead of selecting a word
        "group/row border-t border-white/5 transition-colors select-none",
        isSelected ? "bg-sky-300/10" : "hover:bg-white/5",
        // A row leaving the list fades out by itself
        isFadingOut && "opacity-0 transition-opacity duration-automatic",
      )}
    >
      {/* The row's own selection, for its cells (see `useIsListEntrySelected`) */}
      <ListEntrySelectedContext value={isSelected}>
        {row.getVisibleCells().map((cell) => (
          <DataTableCell key={cell.id} cell={cell} layout={layout} isRowSelected={isSelected} />
        ))}
      </ListEntrySelectedContext>
    </tr>
  );
}

/**
 */
export const MemoizedDataTableRow = memo(DataTableRow) as typeof DataTableRow;

interface DataTableCellProps<TRow> {
  cell: Cell<TRow, unknown>;
  layout: ColumnLayout;
  isRowSelected: boolean;
}

/**
 * One cell. A pinned cell has a solid background (the table's, so cells scrolling under it don't show
 * through) with the row's hover or selection color laid over it, matching the rest of the row.
 */
function DataTableCell<TRow>({ cell, layout, isRowSelected }: DataTableCellProps<TRow>) {
  const columnId = cell.column.id;
  const isPinned = isPinnedColumn(layout, columnId);
  return (
    <td
      style={createColumnCellStyle(layout, columnId)}
      className={cn(
        "overflow-hidden px-1.5 py-1",
        isPinned && "bg-(--data-table-background)",
        createPinnedEdgeClassName(layout, columnId),
      )}
    >
      {isPinned && (
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 transition-colors",
            isRowSelected ? "bg-sky-300/10" : "group-hover/row:bg-white/5",
          )}
        />
      )}
      <div {...{ [COLUMN_CONTENT_ATTRIBUTE]: columnId }} className="relative w-max max-w-full">
        {flexRender(cell.column.columnDef.cell, cell.getContext())}
      </div>
    </td>
  );
}
