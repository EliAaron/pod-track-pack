import { useEffect, useState } from "react";

/** Returns true while `isOn` is true, and for `holdMilliseconds` after it turned false. */
export function useHeldOn(isOn: boolean, holdMilliseconds: number): boolean {
  const [isHeld, setIsHeld] = useState(isOn);
  if (isOn && !isHeld) {
    // Kept from this drawing for later ones: React draws again at once, before showing anything
    setIsHeld(true);
  }
  useEffect(() => {
    if (isOn || !isHeld) {
      return undefined;
    }
    const timer = setTimeout(() => setIsHeld(false), holdMilliseconds);
    return () => clearTimeout(timer);
  }, [isOn, isHeld, holdMilliseconds]);

  return isOn || isHeld;
}
