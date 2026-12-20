import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Returns a function that stays the same between redraws but always calls the latest `callback` given.
 * Handed to memoized children (`memo`), it keeps them from redrawing just because their parent made a
 * new function on its own redraw.
 */
export function useStableCallback<TArguments extends unknown[], TResult>(
  callback: (...args: TArguments) => TResult,
): (...args: TArguments) => TResult {
  const callbackRef = useRef(callback);
  useLayoutEffect(() => {
    callbackRef.current = callback;
  });
  return useCallback((...args: TArguments) => callbackRef.current(...args), []);
}
