import type { AppInfoApi } from "@shared/app-info/app-info-ipc";
import type { BackupApi } from "@shared/backup/backup-ipc";
import type { ChannelsApi } from "@shared/channels/channels-ipc";
import type { DownloadsApi } from "@shared/downloads/downloads-ipc";
import type { EpisodesApi } from "@shared/episodes/episodes-ipc";
import type { FoldersApi } from "@shared/folders/folders-ipc";
import type { HelperProgramsApi } from "@shared/helper-programs/helper-programs-ipc";
import type { Mp3LibraryApi } from "@shared/mp3-library/mp3-library-ipc";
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
  backup: BackupApi;
  channels: ChannelsApi;
  downloads: DownloadsApi;
  episodes: EpisodesApi;
  folders: FoldersApi;
  helperPrograms: HelperProgramsApi;
  mp3Library: Mp3LibraryApi;
  settings: SettingsApi;
  singleLink: SingleLinkApi;
}
