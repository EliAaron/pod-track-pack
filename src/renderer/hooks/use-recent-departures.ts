import { useEffect, useState } from "react";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";

/** A list as it was last drawn, and the entries that left it a moment ago. */
interface FollowedList<TEntry> {
  entries: readonly TEntry[];
  departedEntries: readonly TEntry[];
}

/**
 * Returns the entries that left a list a moment ago (the motion set's standard duration), so their rows can
 * fade out before they go while the list itself is shown as it is now. An entry that comes back is no
 * longer one of them.
 *
 * @param entries The list; the same object between redraws unless it changes.
 * @param getKey Returns an entry's key; the same function between redraws.
 */
export function useRecentDepartures<TEntry>(
  entries: readonly TEntry[],
  getKey: (entry: TEntry) => string,
): readonly TEntry[] {
  const [followed, setFollowed] = useState<FollowedList<TEntry>>({ entries, departedEntries: [] });
  const { departedEntries } = followed;
  if (followed.entries !== entries) {
    // Kept from this drawing for later ones: React draws again at once, before showing anything
    setFollowed({ entries, departedEntries: listDepartedEntries(followed, entries, getKey) });
  }
  useEffect(() => {
    if (departedEntries.length === 0) {
      return undefined;
    }
    const timer = setTimeout(
      () => setFollowed((current) => ({ ...current, departedEntries: [] })),
      MOTION_MILLISECONDS.standard,
    );
    return () => clearTimeout(timer);
  }, [departedEntries]);

  return departedEntries;
}

/** Returns the entries that are gone from the list now: the ones gone before, and the ones that just left. */
function listDepartedEntries<TEntry>(
  { entries: entriesBefore, departedEntries }: FollowedList<TEntry>,
  entries: readonly TEntry[],
  getKey: (entry: TEntry) => string,
): readonly TEntry[] {
  const keysNow = new Set(entries.map(getKey));
  const goneEntries = [...departedEntries, ...entriesBefore].filter(
    (entry) => !keysNow.has(getKey(entry)),
  );
  // The same list as before where nothing is gone, so nothing is drawn again for it
  return goneEntries.length === 0 && departedEntries.length === 0 ? departedEntries : goneEntries;
}
