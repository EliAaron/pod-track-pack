/**
 * Returns a function that runs `action` only once calls have stopped for `delayMilliseconds`,
 * with the arguments of the last call. Useful for saving after a burst of changes.
 */
export function debounce<TArguments extends unknown[]>(
  action: (...actionArguments: TArguments) => void,
  delayMilliseconds: number,
): (...actionArguments: TArguments) => void {
  let pendingTimer: ReturnType<typeof setTimeout> | undefined;
  return (...actionArguments) => {
    clearTimeout(pendingTimer);
    pendingTimer = setTimeout(() => action(...actionArguments), delayMilliseconds);
  };
}
