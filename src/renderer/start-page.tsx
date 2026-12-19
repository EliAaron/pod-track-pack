import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MOTION_EASING_CSS, MOTION_MILLISECONDS } from "@shared/motion/motion";
import { APP_DARK_COLOR } from "@shared/styles/app-colors";
import { ErrorBoundary } from "./components/error-boundary";
import { WindowErrorMessage } from "./components/window-error-message";

/** Starts a window's page: gives the CSS the app's colors and motion, then draws the root component. */
export function startPage(rootComponent: ReactNode): void {
  showAppStylesToCss();
  renderIntoRootElement(rootComponent);
}

/**
 * Sets the CSS variables that read the app's colors (`--app-dark`) and motion (`--motion-quick` and the
 * other durations, `--motion-easing`; see `globals.css`).
 */
function showAppStylesToCss(): void {
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--app-dark", APP_DARK_COLOR);
  for (const [duration, milliseconds] of Object.entries(MOTION_MILLISECONDS)) {
    rootStyle.setProperty(`--motion-${duration}`, `${milliseconds}ms`);
  }
  rootStyle.setProperty("--motion-easing", MOTION_EASING_CSS);
}

/**
 * Draws a page's root component into its element with id "root". If the whole page fails, a calm note
 * shows instead (a window's own parts can be guarded further inside).
 */
function renderIntoRootElement(rootComponent: ReactNode): void {
  const rootElement = document.getElementById("root");
  if (!rootElement) {
    throw new Error('The page has no element with id "root".');
  }
  // StrictMode: development-only checks that warn about common React mistakes. It has no effect in production.
  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary partName="This window's page" fallback={<WindowErrorMessage />}>
        {rootComponent}
      </ErrorBoundary>
    </StrictMode>,
  );
}
