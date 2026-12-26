import { useCallback, useMemo, useState } from "react";
import { useStableCallback } from "@/hooks/use-stable-callback";

/** The ticked entries of a list, by key, with ways to change them (the same functions between redraws). */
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

/** How the ticks of a list are kept. */
interface TicksOptions {
  /**
   * True where an entry that left the list never comes back ticked. Without it, one that comes back before
   * the ticks are next changed is ticked again (e.g. as the list's filter is taken back).
   */
  areGoneKeysForgotten?: boolean;
}

/**
 * Keeps which entries of a list are ticked. An entry that leaves the list is no longer ticked.
 *
 * @param shownKeys The keys of the entries the list shows; the same list between redraws unless it changes.
 */
export function useTickedKeys(
  shownKeys: readonly string[],
  { areGoneKeysForgotten = false }: TicksOptions = {},
): TickedKeys {
  const [storedKeys, setStoredKeys] = useState<ReadonlySet<string>>(() => new Set());
  const shownKeySet = useMemo(() => new Set(shownKeys), [shownKeys]);
  const tickedKeys = useMemo(
    () => new Set([...storedKeys].filter((key) => shownKeySet.has(key))),
    [storedKeys, shownKeySet],
  );
  if (areGoneKeysForgotten && tickedKeys.size < storedKeys.size) {
    // React draws again at once, before showing anything
    setStoredKeys(tickedKeys);
  }

  const setTicked = useStableCallback((keys: readonly string[], isTicked: boolean) =>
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
  );
  const toggleTicked = useStableCallback((key: string) => setTicked([key], !tickedKeys.has(key)));
  const clearTicked = useCallback(() => setStoredKeys(new Set()), []);

  return { tickedKeys, setTicked, toggleTicked, clearTicked };
}
