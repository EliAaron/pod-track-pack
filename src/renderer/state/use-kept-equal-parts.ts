import { useState } from "react";
import { keepEqualParts } from "./keep-equal-parts";

/**
 * Returns plain data that is worked out anew now and then, with the parts that equal the ones before as they
 * were (see `keepEqualParts`): the same object as long as nothing in it is different.
 *
 * @param data The data; the same object between redraws unless it was worked out anew.
 */
export function useKeptEqualParts<TData>(data: TData): TData {
  const [followed, setFollowed] = useState({ data, keptData: data });
  if (followed.data !== data) {
    // Kept from this drawing for later ones: React draws again at once, before showing anything
    setFollowed({ data, keptData: keepEqualParts(followed.keptData, data) });
  }
  return followed.keptData;
}
