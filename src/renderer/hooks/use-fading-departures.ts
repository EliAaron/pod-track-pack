import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";

/** A list as it shows while entries that are gone from it still fade out. */
interface FadingDepartures<TList> {
  shownList: TList;
  /** The keys of the entries whose rows fade out: they are gone from the list. */
  leavingKeys: ReadonlySet<string>;
}

/**
 * Lets entries that are gone from a list fade out before their rows leave it: until then the list shows as
 * it was.
 *
 * @param list The list; the same object between redraws unless it changes.
 * @param listKeys Returns the keys of the list's entries; the same function between redraws.
 * @param fadeMilliseconds How long the rows take to fade out; the motion set's standard duration when not
 *   given.
 */
export function useFadingDepartures<TList>(
  list: TList,
  listKeys: (list: TList) => string[],
  fadeMilliseconds: number = MOTION_MILLISECONDS.standard,
): FadingDepartures<TList> {
  const [shownList, setShownList] = useState(list);
  const latestListRef = useRef(list);
  useLayoutEffect(() => {
    latestListRef.current = list;
  });
  const leavingKeys = useMemo(() => {
    const keysNow = new Set(listKeys(list));
    return new Set(listKeys(shownList).filter((key) => !keysNow.has(key)));
  }, [list, shownList, listKeys]);
  const isFading = leavingKeys.size > 0;

  if (!isFading && shownList !== list) {
    // Nothing left the list: React draws it again at once, before showing anything
    setShownList(list);
  }
  useEffect(() => {
    if (!isFading) {
      return undefined;
    }
    const timer = setTimeout(() => setShownList(latestListRef.current), fadeMilliseconds);
    return () => clearTimeout(timer);
  }, [isFading, fadeMilliseconds]);

  return { shownList, leavingKeys };
}
