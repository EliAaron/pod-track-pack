import { contextBridge } from "electron";
import { PRELOAD_API_GLOBAL_NAME, type PreloadApi } from "@shared/preload-api";
import { appInfoApi } from "./app-info-api";

// Preload script: runs before the renderer page loads and is the only bridge between the page and Electron.
// It exposes a small, typed API as `window.api`; the page itself has no access to Node or Electron.

const preloadApi: PreloadApi = {
  appInfo: appInfoApi,
};

contextBridge.exposeInMainWorld(PRELOAD_API_GLOBAL_NAME, preloadApi);
