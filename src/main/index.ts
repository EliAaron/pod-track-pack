import { app, type BrowserWindow } from "electron";
import { APP_NAME } from "@shared/app-info/app-name";
import { registerAppInfoIpcHandlers } from "./app-info/app-info-ipc-handlers";
import { isolateDevelopmentData } from "./development/development-data";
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
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(startApp).catch(quitWithError);
}

/** Registers the answers to the pages' requests and opens the main window. */
function startApp(): void {
  removeApplicationMenu();
  applyDarkNativeTheme();
  registerAppInfoIpcHandlers();
  const mainWindow = createMainWindow();
  app.on("second-instance", () => bringToFront(mainWindow));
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
