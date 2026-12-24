import { app, ipcMain } from "electron";
import { isAbsolute, relative } from "node:path";
import { APP_UPDATES_CHANNELS, type AppInstallation } from "@shared/app-updates/app-updates-ipc";
import { registerStatusFollowers } from "../ipc/status-followers";
import type { AppUpdateController } from "./app-update-controller";

/**
 * Answers the pages' requests about the app's updates: their status, a look now, a download, a restart to
 * update, and how the app is installed.
 */
export function registerAppUpdatesIpcHandlers(controller: AppUpdateController): void {
  registerStatusFollowers(controller, APP_UPDATES_CHANNELS);
  ipcMain.on(APP_UPDATES_CHANNELS.checkNow, () => controller.checkNow());
  ipcMain.on(APP_UPDATES_CHANNELS.download, () => controller.download());
  ipcMain.on(APP_UPDATES_CHANNELS.restartToUpdate, () => controller.restartToUpdate());
  ipcMain.handle(APP_UPDATES_CHANNELS.readInstallation, readInstallation);
}

/** Whether the app runs from Program Files (installed for all users). */
function readInstallation(): AppInstallation {
  const programFilesPath = process.env.ProgramFiles;
  if (!programFilesPath) {
    return { isForAllUsers: false };
  }
  const pathInside = relative(programFilesPath, app.getPath("exe"));
  return { isForAllUsers: !pathInside.startsWith("..") && !isAbsolute(pathInside) };
}
