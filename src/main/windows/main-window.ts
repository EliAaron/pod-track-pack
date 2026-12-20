import { BrowserWindow } from "electron";
import { APP_NAME } from "@shared/app-info/app-name";
import {
  MAIN_WINDOW_TITLE_BAR_COLORS,
  MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS,
} from "@shared/main-window/title-bar";
import type { SettingsStore } from "../settings/settings-store";
import { createAppWebPreferences } from "./app-web-preferences";
import {
  placeMainWindow,
  readMainWindowPlacement,
  rememberMainWindowPlacement,
} from "./main-window-placement";
import { restrictNavigation } from "./navigation-restrictions";
import { loadRendererPage } from "./renderer-page";

const DEFAULT_SIZE = { width: 1100, height: 720 };
const MINIMUM_SIZE = { width: 640, height: 420 };

/**
 * Creates the main window where it was last time (size, position, maximized), hidden while its page
 * loads and shown once the page can draw. It has no separate Windows title bar: the page's top row is the
 * title bar (it can be dragged), and the window's own buttons are drawn over its right end in the app's
 * colors ("title bar overlay").
 */
export function createMainWindow(settingsStore: SettingsStore): BrowserWindow {
  const placement = readMainWindowPlacement(settingsStore, MINIMUM_SIZE);
  const mainWindow = new BrowserWindow({
    title: APP_NAME,
    ...DEFAULT_SIZE,
    minWidth: MINIMUM_SIZE.width,
    minHeight: MINIMUM_SIZE.height,
    show: false,
    // Matches the app's dark background, so the window never flashes white while loading
    backgroundColor: MAIN_WINDOW_TITLE_BAR_COLORS.background,
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: MAIN_WINDOW_TITLE_BAR_COLORS.background,
      symbolColor: MAIN_WINDOW_TITLE_BAR_COLORS.symbols,
      height: MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS,
    },
    autoHideMenuBar: true,
    webPreferences: createAppWebPreferences(),
  });
  const placedBounds = placeMainWindow(mainWindow, placement.bounds);
  restrictNavigation(mainWindow.webContents);
  mainWindow.once("ready-to-show", () => {
    showFirstTime(mainWindow, placement.isMaximized);
    // From its first showing on: placing the hidden window doesn't count as the user moving it
    rememberMainWindowPlacement(mainWindow, settingsStore, placedBounds);
  });
  // A failed load is logged, not fatal: in development a page reload during startup also counts as a failure.
  loadRendererPage(mainWindow).catch((error: unknown) =>
    console.error("Main window page failed to load.", error),
  );
  return mainWindow;
}

/** Shows the window for the first time, maximized if it was when it last closed. */
function showFirstTime(mainWindow: BrowserWindow, isMaximized: boolean): void {
  // Maximizing also shows the window
  if (isMaximized) {
    mainWindow.maximize();
  } else {
    mainWindow.show();
  }
}
