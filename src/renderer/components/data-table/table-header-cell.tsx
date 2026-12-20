import type { CSSProperties } from "react";
import { flexRender, type Header } from "@tanstack/react-table";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "cn";
import { WithTooltip } from "@/components/with-tooltip";
import { COLUMN_CONTENT_ATTRIBUTE } from "./column-fitting";

/** Props of `TableHeaderCell`. */
interface TableHeaderCellProps<TRow> {
  header: Header<TRow, unknown>;
  onFitToContent: (columnId: string) => void;
  /** Width and, for a pinned column, its place (see `createColumnCellStyle`). */
  style: CSSProperties;
  className?: string;
}

/** A column header: its title (a click sorts by it), and a border to drag or double-click. */
export function TableHeaderCell<TRow>({
  header,
  onFitToContent,
  style,
  className,
}: TableHeaderCellProps<TRow>) {
  const { column } = header;
  const canSort = column.getCanSort();
  const sortDirection = column.getIsSorted();
  const SortIcon = sortDirection === "desc" ? ArrowDown : ArrowUp;

  return (
    <th
      style={{ position: "relative", ...style }}
      className={cn(
        "bg-neutral-900 px-1.5 py-2 text-left text-xs font-normal tracking-wider text-muted-foreground uppercase",
        className,
      )}
    >
      <div {...{ [COLUMN_CONTENT_ATTRIBUTE]: column.id }} className="w-max max-w-full">
        {canSort ? (
          <button
            type="button"
            onClick={column.getToggleSortingHandler()}
            className="flex items-center gap-1 uppercase hover:text-foreground"
          >
            {flexRender(column.columnDef.header, header.getContext())}
            {sortDirection && <SortIcon className="size-3" />}
          </button>
        ) : (
          flexRender(column.columnDef.header, header.getContext())
        )}
      </div>
      {column.getCanResize() && (
        <WithTooltip text="Drag to resize; double-click to fit the content">
          <div
            role="separator"
            onMouseDown={header.getResizeHandler()}
            onDoubleClick={() => onFitToContent(column.id)}
            className={cn(
              "absolute top-1 right-0 bottom-1 w-1.5 cursor-col-resize rounded transition-colors select-none hover:bg-sky-300/40",
              column.getIsResizing() && "bg-sky-300/60",
            )}
          />
        </WithTooltip>
      )}
    </th>
  );
}
