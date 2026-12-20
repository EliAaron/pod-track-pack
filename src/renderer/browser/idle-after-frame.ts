/**
 * Runs the callback at the first idle moment after the page's next frame has been drawn, or once
 * `waitLimitMilliseconds` have passed without one. Returns a function that cancels it.
 */
export function runWhenIdleAfterNextFrame(
  callback: () => void,
  waitLimitMilliseconds: number,
): () => void {
  let idleCallbackId: number | undefined;
  const frameId = requestAnimationFrame(() => {
    idleCallbackId = requestIdleCallback(callback, { timeout: waitLimitMilliseconds });
  });
  return () => {
    cancelAnimationFrame(frameId);
    if (idleCallbackId !== undefined) {
      cancelIdleCallback(idleCallbackId);
    }
  };
}
