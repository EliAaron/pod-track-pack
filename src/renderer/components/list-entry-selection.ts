import { createContext, useContext } from "react";

/**
 * Whether the list entry a component is drawn in is selected (highlighted): given around each row of a
 */
export const ListEntrySelectedContext = createContext(false);

/** Returns true while the table row or tile this component is drawn in is selected. */
export function useIsListEntrySelected(): boolean {
  return useContext(ListEntrySelectedContext);
}
