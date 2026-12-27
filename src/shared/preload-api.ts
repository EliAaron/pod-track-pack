import type { AppInfoApi } from "@shared/app-info/app-info-ipc";
import type { AppUpdatesApi } from "@shared/app-updates/app-updates-ipc";
import type { BackupApi } from "@shared/backup/backup-ipc";
import type { BrowserApi } from "@shared/browser/browser-ipc";
import type { ChannelsApi } from "@shared/channels/channels-ipc";
import type { ClipboardApi } from "@shared/clipboard/clipboard-ipc";
import type { DownloadsApi } from "@shared/downloads/downloads-ipc";
import type { EpisodesApi } from "@shared/episodes/episodes-ipc";
import type { FoldersApi } from "@shared/folders/folders-ipc";
import type { GoogleAccountApi } from "@shared/google-account/google-account-ipc";
import type { HelperProgramsApi } from "@shared/helper-programs/helper-programs-ipc";
import type { Mp3LibraryApi } from "@shared/mp3-library/mp3-library-ipc";
import type { Mp3LibrarySyncApi } from "@shared/mp3-library-sync/mp3-library-sync-ipc";
import type { NetworkTrafficApi } from "@shared/network-traffic/network-traffic-ipc";
import type { SavedFilesApi } from "@shared/saved-files/saved-files-ipc";
import type { SettingsApi } from "@shared/settings/settings-ipc";
import type { SingleLinkApi } from "@shared/single-link/single-link-ipc";

/** Name of the global object the preload script exposes to the renderer (`window.api`). */
export const PRELOAD_API_GLOBAL_NAME = "api";

/**
 * Everything the preload script exposes to the renderer, one entry per feature.
 * Only the renderer's platform layer (`src/renderer/platform/`) uses it.
 */
export interface PreloadApi {
  appInfo: AppInfoApi;
  appUpdates: AppUpdatesApi;
  backup: BackupApi;
  browser: BrowserApi;
  channels: ChannelsApi;
  clipboard: ClipboardApi;
  downloads: DownloadsApi;
  episodes: EpisodesApi;
  folders: FoldersApi;
  googleAccount: GoogleAccountApi;
  helperPrograms: HelperProgramsApi;
  mp3Library: Mp3LibraryApi;
  mp3LibrarySync: Mp3LibrarySyncApi;
  networkTraffic: NetworkTrafficApi;
  savedFiles: SavedFilesApi;
  settings: SettingsApi;
  singleLink: SingleLinkApi;
}
