import { contextBridge } from "electron";
import { PRELOAD_API_GLOBAL_NAME, type PreloadApi } from "@shared/preload-api";
import { appInfoApi } from "./app-info-api";
import { appUpdatesApi } from "./app-updates-api";
import { backupApi } from "./backup-api";
import { browserApi } from "./browser-api";
import { channelsApi } from "./channels-api";
import { clipboardApi } from "./clipboard-api";
import { downloadsApi } from "./downloads-api";
import { episodesApi } from "./episodes-api";
import { foldersApi } from "./folders-api";
import { googleAccountApi } from "./google-account-api";
import { helperProgramsApi } from "./helper-programs-api";
import { mp3LibraryApi } from "./mp3-library-api";
import { mp3LibrarySyncApi } from "./mp3-library-sync-api";
import { networkTrafficApi } from "./network-traffic-api";
import { savedFilesApi } from "./saved-files-api";
import { settingsApi } from "./settings-api";
import { singleLinkApi } from "./single-link-api";

// Preload script: runs before the renderer page loads and is the only bridge between the page and Electron.
// It exposes a small, typed API as `window.api`; the page itself has no access to Node or Electron.

const preloadApi: PreloadApi = {
  appInfo: appInfoApi,
  appUpdates: appUpdatesApi,
  backup: backupApi,
  browser: browserApi,
  channels: channelsApi,
  clipboard: clipboardApi,
  downloads: downloadsApi,
  episodes: episodesApi,
  folders: foldersApi,
  googleAccount: googleAccountApi,
  helperPrograms: helperProgramsApi,
  mp3Library: mp3LibraryApi,
  mp3LibrarySync: mp3LibrarySyncApi,
  networkTraffic: networkTrafficApi,
  savedFiles: savedFilesApi,
  settings: settingsApi,
  singleLink: singleLinkApi,
};

contextBridge.exposeInMainWorld(PRELOAD_API_GLOBAL_NAME, preloadApi);
