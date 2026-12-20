import { useEffect, useState } from "react";
import { runWhenIdleAfterNextFrame } from "@/browser/idle-after-frame";
import {
  MAIN_WINDOW_SCREENS,
  type MainWindowScreen,
} from "@/main-window-state/main-window-screens";

/** The longest wait for an idle moment before the next hidden screen is built anyway. */
const IDLE_WAIT_LIMIT_MILLISECONDS = 2000;

/**
 * Returns the screens that are built (mounted). The shown screen is built at once; the others are built
 * one at a time, once the window has drawn a picture and the page is idle, so they don't delay the
 * window's appearance. A screen chosen before its turn is built at once. Once built, a screen stays built
 * for the rest of the app run, so switching screens never interrupts anything.
 */
export function useMountedScreens(activeScreen: MainWindowScreen): ReadonlySet<MainWindowScreen> {
  const [mountedScreens, setMountedScreens] = useState<ReadonlySet<MainWindowScreen>>(
    () => new Set([activeScreen]),
  );

  if (!mountedScreens.has(activeScreen)) {
    setMountedScreens(new Set([...mountedScreens, activeScreen]));
  }

  useEffect(() => {
    const nextScreen = MAIN_WINDOW_SCREENS.find(
      ({ screen }) => !mountedScreens.has(screen),
    )?.screen;
    if (!nextScreen) {
      return undefined;
    }
    return runWhenIdleAfterNextFrame(
      () => setMountedScreens((currentScreens) => new Set([...currentScreens, nextScreen])),
      IDLE_WAIT_LIMIT_MILLISECONDS,
    );
  }, [mountedScreens]);

  return mountedScreens;
}
