import { APP_DARK_COLOR } from "@shared/styles/app-colors";

/**
 * Height of the main window's top row. The window has no separate Windows title bar: its own buttons
 * (minimize, maximize, close) are drawn over this row, in the app's colors.
 */
export const MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS = 52;

/** Colors of the window's own buttons: the app's background, and its dimmed text for the symbols. */
export const MAIN_WINDOW_TITLE_BAR_COLORS = {
  background: APP_DARK_COLOR,
  symbols: "#a1a1a1",
} as const;
