import { useEffect, useState } from "react";

/**
 * Returns the current time, renewed at the given interval: for texts that tell how long ago something
 * was (e.g. "5 minutes ago"), which must change as time passes.
 */
export function useNow(intervalMilliseconds: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMilliseconds);
    return () => clearInterval(timer);
  }, [intervalMilliseconds]);
  return now;
}
