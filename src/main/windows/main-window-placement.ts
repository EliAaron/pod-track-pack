import type { BrowserWindow, Rectangle } from "electron";
import { z } from "zod";
import { defineSettingsSection } from "@shared/settings/settings-section";
import { completeObject } from "@shared/settings/setting-schemas";
import { debounce } from "@shared/timing/debounce";
import type { SettingsStore } from "../settings/settings-store";
import { areRectanglesEqual, fitIntoWorkArea, isCenterOnAnyDisplay } from "./screen-geometry";

/** Wait after the window stops moving or resizing before its placement is saved. */
const SAVE_DELAY_MILLISECONDS = 500;

/** A stored rectangle: valid only with four finite numbers. */
const RECTANGLE_SCHEMA = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
});

/** Where the main window was, remembered between runs. */
const MAIN_WINDOW_PLACEMENT_SETTINGS = defineSettingsSection(
  "mainWindowPlacement",
  completeObject({
    /** Position and size at normal size (not maximized), or null before the window was first placed. */
    normalBounds: RECTANGLE_SCHEMA.nullable().catch(null),
    isMaximized: z.boolean().catch(false),
  }),
);

/** Where the main window opens. */
interface MainWindowPlacement {
  /** Position and size at normal size, or undefined for the default (centered, default size). */
  bounds: Rectangle | undefined;
  isMaximized: boolean;
}

/**
 * Returns where the main window was last time. Bounds that are invalid or no longer on a connected
 * monitor (e.g. one that was unplugged) are dropped, so the window opens centered at its default size.
 */
export function readMainWindowPlacement(
  settingsStore: SettingsStore,
  minimumSize: { width: number; height: number },
): MainWindowPlacement {
  const { normalBounds, isMaximized } = settingsStore.loadSection(MAIN_WINDOW_PLACEMENT_SETTINGS);
  const isUsable =
    normalBounds !== null &&
    normalBounds.width >= minimumSize.width &&
    normalBounds.height >= minimumSize.height &&
    isCenterOnAnyDisplay(normalBounds);
  return { bounds: isUsable ? normalBounds : undefined, isMaximized };
}

/** How a window was placed: the bounds it was given, and its bounds as Windows reports them right after. */
interface PlacedBounds {
  givenBounds: Rectangle;
  /** They may differ from the given ones by rounding (at a display scale such as 125%). */
  reportedBounds: Rectangle;
}

/**
 * Puts a main window not yet shown at the bounds it had last time (or leaves it at its default size), fitted
 * into its monitor's work area. Electron makes a window drawing its own title row a little wider than the
 * bounds it is made with, and remembering that size made the window grow with every run; giving the bounds
 * again once it exists undoes that. Returns how it was placed, or null at the default size.
 */
export function placeMainWindow(
  window: BrowserWindow,
  storedBounds: Rectangle | undefined,
): PlacedBounds | null {
  if (storedBounds) {
    window.setBounds(storedBounds);
  }
  fitIntoMonitorWorkArea(window);
  return storedBounds
    ? { givenBounds: storedBounds, reportedBounds: window.getNormalBounds() }
    : null;
}

/**
 * Moves (or makes smaller) a window so its drawn area lies within its monitor's work area: not under the
 * taskbar, nor past a screen's edge.
 */
function fitIntoMonitorWorkArea(window: BrowserWindow): void {
  const contentBounds = window.getContentBounds();
  const fittedBounds = fitIntoWorkArea(contentBounds);
  if (!areRectanglesEqual(fittedBounds, contentBounds)) {
    window.setContentBounds(fittedBounds);
  }
}

/**
 * Saves the main window's placement whenever it is moved, resized, maximized, or restored, and when it
 * closes. Full screen and minimized are not saved, so the window reopens as it was used last.
 * While the window is still where it was placed, the bounds it was given are saved, not the rounded ones
 * Windows reports, so it never creeps by a pixel from run to run.
 */
export function rememberMainWindowPlacement(
  window: BrowserWindow,
  settingsStore: SettingsStore,
  placedBounds: PlacedBounds | null,
): void {
  const savePlacement = () => {
    if (window.isDestroyed() || window.isFullScreen() || window.isMinimized()) {
      return;
    }
    const normalBounds = window.getNormalBounds();
    const isStillAsPlaced =
      placedBounds !== null && areRectanglesEqual(normalBounds, placedBounds.reportedBounds);
    settingsStore.saveSection(MAIN_WINDOW_PLACEMENT_SETTINGS, {
      normalBounds: isStillAsPlaced ? placedBounds.givenBounds : normalBounds,
      isMaximized: window.isMaximized(),
    });
  };
  const savePlacementSoon = debounce(savePlacement, SAVE_DELAY_MILLISECONDS);
  window.on("resize", savePlacementSoon);
  window.on("move", savePlacementSoon);
  window.on("maximize", savePlacementSoon);
  window.on("unmaximize", savePlacementSoon);
  window.on("close", savePlacement);
}
