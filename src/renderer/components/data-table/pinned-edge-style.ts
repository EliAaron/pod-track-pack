import type { ColumnLayout } from "./column-layout";

/** The soft shadow at the right edge of the pinned columns, shown while the table scrolls sideways. */
export function createPinnedEdgeClassName(layout: ColumnLayout, columnId: string): string {
  return columnId === layout.lastPinnedColumnId
    ? "transition-shadow duration-standard group-data-[scrolled-sideways=true]/table:shadow-[10px_0_10px_-10px_rgb(0_0_0/0.8)]"
    : "";
}
