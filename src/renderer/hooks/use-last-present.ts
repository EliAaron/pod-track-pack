import { useState } from "react";

/**
 * Returns the value, or while it is null the last value it had (e.g. for a panel that still shows its
 * content while it closes); null until it first has one.
 */
export function useLastPresent<TValue>(value: TValue | null): TValue | null {
  const [lastValue, setLastValue] = useState(value);
  if (value !== null && value !== lastValue) {
    // Kept from this drawing for later ones: React draws again at once, before showing anything
    setLastValue(value);
  }
  return value ?? lastValue;
}
