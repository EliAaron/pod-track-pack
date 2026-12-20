import { useCallback, useMemo, useState } from "react";

/** The ticked entries of a list, by key, with ways to change them. */
export interface TickedKeys {
  /** The ticked entries that the list still shows. */
  tickedKeys: ReadonlySet<string>;
  /** Ticks or unticks the given entries. */
  setTicked: (keys: readonly string[], isTicked: boolean) => void;
  /** Ticks an entry that isn't ticked, and unticks one that is. */
  toggleTicked: (key: string) => void;
  /** Unticks everything. */
  clearTicked: () => void;
}

/**
 * Keeps which entries of a list are ticked. An entry that leaves the list is no longer ticked; it is
 * ticked again only when it comes back before the ticks are next changed.
 *
 * @param shownKeys The keys of the entries the list shows; the same list between redraws unless it changes.
 */
export function useTickedKeys(shownKeys: readonly string[]): TickedKeys {
  const [storedKeys, setStoredKeys] = useState<ReadonlySet<string>>(() => new Set());
  const shownKeySet = useMemo(() => new Set(shownKeys), [shownKeys]);
  const tickedKeys = useMemo(
    () => new Set([...storedKeys].filter((key) => shownKeySet.has(key))),
    [storedKeys, shownKeySet],
  );

  const setTicked = useCallback(
    (keys: readonly string[], isTicked: boolean) =>
      setStoredKeys((currentKeys) => {
        // What left the list is dropped with each change, so it doesn't come back ticked
        const nextKeys = new Set([...currentKeys].filter((key) => shownKeySet.has(key)));
        for (const key of keys) {
          if (isTicked) {
            nextKeys.add(key);
          } else {
            nextKeys.delete(key);
          }
        }
        return nextKeys;
      }),
    [shownKeySet],
  );
  const toggleTicked = useCallback(
    (key: string) => setTicked([key], !tickedKeys.has(key)),
    [setTicked, tickedKeys],
  );
  const clearTicked = useCallback(() => setStoredKeys(new Set()), []);

  return { tickedKeys, setTicked, toggleTicked, clearTicked };
}
