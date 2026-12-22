/**
 * Returns a function that passes calls on to `callback` at most once per interval: the first call, then
 * the first after each interval; the calls in between are dropped. Fit for progress, which is told again
 * soon and once more at its end.
 */
export function throttle<TArguments extends unknown[]>(
  callback: (...callArguments: TArguments) => void,
  intervalMilliseconds: number,
): (...callArguments: TArguments) => void {
  let lastCallMilliseconds = Number.NEGATIVE_INFINITY;
  return (...callArguments) => {
    const nowMilliseconds = Date.now();
    if (nowMilliseconds - lastCallMilliseconds >= intervalMilliseconds) {
      lastCallMilliseconds = nowMilliseconds;
      callback(...callArguments);
    }
  };
}
