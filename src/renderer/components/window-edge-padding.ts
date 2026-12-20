import { MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS } from "@shared/main-window/title-bar";

/**
 * Room that what pops up over the page (a tooltip, a drop-down list) keeps from the window's edges, in
 * pixels; at the top, the main window's row of tabs, where Windows draws the window's own buttons over
 * the page.
 */
export const WINDOW_EDGE_PADDING = {
  top: MAIN_WINDOW_TITLE_BAR_HEIGHT_PIXELS,
  right: 8,
  bottom: 8,
  left: 8,
} as const;
