import { app, type BrowserWindow } from "electron";
import { APP_NAME } from "@shared/app-info/app-name";
import { isolateDevelopmentData } from "./development/development-data";
import { useBrowserUserAgent } from "./network/web-requests";
import { registerPictureScheme } from "./pictures/picture-protocol";
import { createAppServices, type AppServices } from "./wiring/app-services";
import { startBackgroundWork, stopBackgroundWork } from "./wiring/background-work";
import { registerIpcHandlers } from "./wiring/ipc-handlers";
import { removeApplicationMenu } from "./windows/application-menu";
import { createMainWindow } from "./windows/main-window";
import { applyDarkNativeTheme } from "./windows/native-theme";

// Electron main process entry point: prepares the app, then starts it once Electron is ready.

isolateDevelopmentData();
// One PodTrackPack at a time: a second start brings the running one's window to the front and quits
if (app.requestSingleInstanceLock()) {
  prepareApp();
} else {
  app.quit();
}

/** Sets what must be set before Electron is ready, then starts the app once it is. */
function prepareApp(): void {
  registerPictureScheme();
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(startApp).catch(quitWithError);
}

/**
 * Creates the app's parts, registers the answers to the pages' requests, opens the main window, and
 * starts what the app does without being asked.
 */
function startApp(): void {
  removeApplicationMenu();
  applyDarkNativeTheme();
  useBrowserUserAgent();
  const services = createAppServices();
  registerIpcHandlers(services);
  const mainWindow = createMainWindow(services.settingsStore);
  app.on("second-instance", () => bringToFront(mainWindow));
  startBackgroundWork(services);
  stopBackgroundWorkBeforeQuit(services);
}

/** Holds the app's quit until what is under way has stopped (see `stopBackgroundWork`). */
function stopBackgroundWorkBeforeQuit(services: AppServices): void {
  app.once("before-quit", (event) => {
    event.preventDefault();
    void stopBackgroundWork(services)
      .catch((error: unknown) => console.error("Stopping the app's work failed.", error))
      .finally(() => app.quit());
  });
}

/** Shows a window in front of the other programs' windows, restoring it if it was minimized. */
function bringToFront(window: BrowserWindow): void {
  if (window.isDestroyed()) {
    return;
  }
  if (window.isMinimized()) {
    window.restore();
  }
  window.show();
  window.focus();
}

function quitWithError(error: unknown): void {
  console.error(`${APP_NAME} failed to start.`, error);
  app.exit(1);
}
