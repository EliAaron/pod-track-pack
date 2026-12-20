import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MOTION_EASING_CSS, MOTION_MILLISECONDS } from "@shared/motion/motion";
import { APP_DARK_COLOR } from "@shared/styles/app-colors";
import { ErrorBoundary } from "./components/error-boundary";
import { TooltipProvider } from "./components/ui/tooltip";
import { WindowErrorMessage } from "./components/window-error-message";
import {
  preloadAllSettingsSections,
  saveUnsavedSettingsNow,
} from "./settings/shared-settings-section";

/** How long the mouse rests on an element before its tooltip shows. */
const TOOLTIP_DELAY_MILLISECONDS = 500;

/** For this long after a tooltip went, the next one shows at once (moving along a row of buttons). */
const TOOLTIP_SKIP_DELAY_MILLISECONDS = 300;

/**
 * Starts a window's page: gives the CSS the app's colors and motion, loads the saved settings (so the
 * page never shows defaults first), draws the root component, and saves settings changes still waiting
 * to be saved as the page goes.
 */
export async function startPage(rootComponent: ReactNode): Promise<void> {
  showAppStylesToCss();
  await preloadSettings();
  renderIntoRootElement(rootComponent);
  window.addEventListener("pagehide", saveUnsavedSettingsNow);
}

/** Loads the saved settings, logging an error instead of failing. */
async function preloadSettings(): Promise<void> {
  await preloadAllSettingsSections().catch((error: unknown) =>
    console.error("Could not load the settings before the first drawing.", error),
  );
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
 * shows instead (a window's own parts are guarded further inside). The page's tooltips share their
 * timing (see `WithTooltip`).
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
        <TooltipProvider
          delayDuration={TOOLTIP_DELAY_MILLISECONDS}
          skipDelayDuration={TOOLTIP_SKIP_DELAY_MILLISECONDS}
        >
          {rootComponent}
        </TooltipProvider>
      </ErrorBoundary>
    </StrictMode>,
  );
}
