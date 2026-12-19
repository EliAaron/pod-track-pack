import { BrowserWindow } from "electron";
import { APP_NAME } from "@shared/app-info/app-name";
import {
  MAIN_WINDOW_TITLE_BAR_COLORS,
  MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS,
} from "@shared/main-window/title-bar";
import { createAppWebPreferences } from "./app-web-preferences";
import { restrictNavigation } from "./navigation-restrictions";
import { loadRendererPage } from "./renderer-page";

const DEFAULT_SIZE = { width: 1100, height: 720 };
const MINIMUM_SIZE = { width: 640, height: 420 };

/**
 * Creates the main window, hidden while its page loads and shown once the page can draw. It has no
 * separate Windows title bar: the page's top row is the title bar (it can be dragged), and the window's
 * own buttons are drawn over its right end in the app's colors ("title bar overlay").
 */
export function createMainWindow(): BrowserWindow {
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
  restrictNavigation(mainWindow.webContents);
  mainWindow.once("ready-to-show", () => mainWindow.show());
  // A failed load is logged, not fatal: in development a page reload during startup also counts as a failure.
  loadRendererPage(mainWindow).catch((error: unknown) =>
    console.error("Main window page failed to load.", error),
  );
  return mainWindow;
}
