import { app, ipcMain } from "electron";
import { APP_INFO_CHANNELS } from "@shared/app-info/app-info-ipc";

/** Answers the renderer's app-info requests. */
export function registerAppInfoIpcHandlers(): void {
  ipcMain.handle(APP_INFO_CHANNELS.getVersion, () => app.getVersion());
}
