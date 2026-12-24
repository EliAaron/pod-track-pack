import { ipcRenderer } from "electron";
import { BROWSER_CHANNELS, type BrowserApi } from "@shared/browser/browser-ipc";

/** Renderer side of the browser feature: forwards calls to the main process over IPC. */
export const browserApi: BrowserApi = {
  openLink: (url) => ipcRenderer.invoke(BROWSER_CHANNELS.openLink, url) as Promise<void>,
};
