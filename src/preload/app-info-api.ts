import { ipcRenderer } from "electron";
import { APP_INFO_CHANNELS, type AppInfoApi } from "@shared/app-info/app-info-ipc";

/** Renderer side of the app-info feature: forwards calls to the main process over IPC. */
export const appInfoApi: AppInfoApi = {
  getVersion: () => ipcRenderer.invoke(APP_INFO_CHANNELS.getVersion) as Promise<string>,
};
