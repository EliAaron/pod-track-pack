import { ipcRenderer } from "electron";
import {
  APP_UPDATES_CHANNELS,
  type AppInstallation,
  type AppUpdatesApi,
  type AppUpdateStatus,
} from "@shared/app-updates/app-updates-ipc";
import { FollowedStatusChannel } from "./followed-status-channel";

const statusChannel = new FollowedStatusChannel<AppUpdateStatus>(APP_UPDATES_CHANNELS);

/** Renderer side of the app's updates: forwards calls to the main process over IPC. */
export const appUpdatesApi: AppUpdatesApi = {
  subscribeToStatus: (listener) => statusChannel.subscribe(listener),
  checkNow: () => ipcRenderer.send(APP_UPDATES_CHANNELS.checkNow),
  download: () => ipcRenderer.send(APP_UPDATES_CHANNELS.download),
  restartToUpdate: () => ipcRenderer.send(APP_UPDATES_CHANNELS.restartToUpdate),
  readInstallation: () =>
    ipcRenderer.invoke(APP_UPDATES_CHANNELS.readInstallation) as Promise<AppInstallation>,
};
