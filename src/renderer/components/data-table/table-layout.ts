import { useCallback, useMemo } from "react";
import type { ColumnSizingState, SortingState, Updater } from "@tanstack/react-table";
import { z } from "zod";
import { defineSettingsSection, type SettingsSection } from "@shared/settings/settings-section";
import { completeObject, recordOfValid } from "@shared/settings/setting-schemas";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";

/** How a table is laid out: its column widths, and the column it is sorted by. */
interface TableLayout {
  /** Width in pixels of each column the user has resized, by column id. */
  columnSizing: ColumnSizingState;
  sortColumnId: string;
  isSortDescending: boolean;
}

/**
 * The tables of one feature whose layouts are remembered, by table name. Each feature keeps them in a
 * settings section of its own.
 */
type TableLayoutsSettings<TTableName extends string> = Record<TTableName, TableLayout>;

/** The layout of a table the user hasn't changed: default widths, sorted by one column. */
export function createTableLayout(sortColumnId: string, isSortDescending = false): TableLayout {
  return { columnSizing: {}, sortColumnId, isSortDescending };
}

/**
 * Defines a feature's settings section of table layouts, with the layout of each of its tables while the
 * user hasn't changed it (see `createTableLayout`).
 */
export function defineTableLayoutsSection<TTableName extends string>(
  name: string,
  defaultLayouts: TableLayoutsSettings<TTableName>,
): SettingsSection<TableLayoutsSettings<TTableName>> {
  const shape = Object.fromEntries(
    Object.entries<TableLayout>(defaultLayouts).map(([tableName, defaultLayout]) => [
      tableName,
      tableLayoutSchema(defaultLayout),
    ]),
  );
  // Cast: the object has one field per table, each a table layout
  const schema = completeObject(shape) as unknown as z.ZodType<TableLayoutsSettings<TTableName>>;
  return defineSettingsSection(name, schema);
}

/** A stored table layout: what is missing or not valid gets the table's default. */
function tableLayoutSchema(defaultLayout: TableLayout) {
  return completeObject({
    columnSizing: recordOfValid(z.number()).catch({}),
    sortColumnId: z.string().catch(defaultLayout.sortColumnId),
    isSortDescending: z.boolean().catch(defaultLayout.isSortDescending),
  });
}

/** A table's layout, in the form the table component takes it, with ways to change it. */
export interface TableLayoutControl {
  columnSizing: ColumnSizingState;
  /** The user's sort (one column). */
  sorting: SortingState;
  /** Called by the table with new widths, or a function that makes them from the current ones. */
  changeColumnSizing: (updater: Updater<ColumnSizingState>) => void;
  /** Keeps the first column of a new sort (the table may also send other entries). */
  changeSorting: (sorting: SortingState) => void;
}

/**
 * Returns the remembered layout of one table (widths and sort), kept by name in a feature's settings
 * section of table layouts, and ways to change it.
 */
export function useTableLayout<TTableName extends string>(
  section: SettingsSection<TableLayoutsSettings<TTableName>>,
  tableName: TTableName,
): TableLayoutControl {
  const { values, updateValues } = usePersistentSettingsSection(section);
  const layout = values[tableName];
  // The same objects between redraws while the layout stays the same, so the table doesn't recalculate
  const sorting = useMemo(
    () => [{ id: layout.sortColumnId, desc: layout.isSortDescending }],
    [layout.sortColumnId, layout.isSortDescending],
  );

  const changeLayout = useCallback(
    (changeTableLayout: (layout: TableLayout) => TableLayout) =>
      updateValues((allLayouts) => ({
        ...allLayouts,
        [tableName]: changeTableLayout(allLayouts[tableName]),
      })),
    [tableName, updateValues],
  );

  return { columnSizing: layout.columnSizing, sorting, ...useTableLayoutChanges(changeLayout) };
}

/** The ways to change a table's layout (the same functions on every redraw, so the table isn't redone). */
function useTableLayoutChanges(
  changeLayout: (changeTableLayout: (layout: TableLayout) => TableLayout) => void,
): Pick<TableLayoutControl, "changeColumnSizing" | "changeSorting"> {
  return {
    changeColumnSizing: useCallback(
      (updater) =>
        changeLayout((current) => ({
          ...current,
          columnSizing: typeof updater === "function" ? updater(current.columnSizing) : updater,
        })),
      [changeLayout],
    ),
    changeSorting: useCallback(
      ([firstSort]) => {
        if (firstSort) {
          changeLayout((current) => ({
            ...current,
            sortColumnId: firstSort.id,
            isSortDescending: firstSort.desc,
          }));
        }
      },
      [changeLayout],
    ),
  };
}
