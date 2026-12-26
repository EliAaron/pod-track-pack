import { useCallback, useState } from "react";

/** The question whether to delete some entries: asked, then answered. */
export interface DeletionQuestion<TEntry> {
  /** The entries the user is asked about; null while nothing is asked. */
  askedEntries: readonly TEntry[] | null;
  /** Asks whether to delete the given entries; the same function between redraws. */
  ask: (entries: readonly TEntry[]) => void;
  /** Deletes the entries asked about. */
  confirm: () => void;
  /** Takes the question back; also called once it was answered. */
  close: () => void;
}

/**
 * Keeps the question whether to delete some entries of a list, so one confirmation serves every button
 * that deletes (a row's own, and the one for the ticked rows).
 *
 * @param deleteEntries Deletes the entries, once the user has confirmed.
 */
export function useDeletionQuestion<TEntry>(
  deleteEntries: (entries: readonly TEntry[]) => void,
): DeletionQuestion<TEntry> {
  const [askedEntries, setAskedEntries] = useState<readonly TEntry[] | null>(null);
  const ask = useCallback(
    (entries: readonly TEntry[]) => setAskedEntries(entries.length > 0 ? entries : null),
    [],
  );
  return {
    askedEntries,
    ask,
    confirm: () => {
      if (askedEntries !== null) {
        deleteEntries(askedEntries);
      }
    },
    close: () => setAskedEntries(null),
  };
}
