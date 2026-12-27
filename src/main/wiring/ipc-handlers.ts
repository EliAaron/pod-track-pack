import { registerAppInfoIpcHandlers } from "../app-info/app-info-ipc-handlers";
import { registerAppUpdatesIpcHandlers } from "../app-updates/app-updates-ipc-handlers";
import { registerClipboardIpcHandlers } from "../clipboard/clipboard-ipc-handlers";
import { registerBackupIpcHandlers } from "../backup/backup-ipc-handlers";
import { registerBrowserIpcHandlers } from "../browser/browser-ipc-handlers";
import { registerChannelsIpcHandlers } from "../channels/channels-ipc-handlers";
import { registerDownloadsIpcHandlers } from "../downloads/downloads-ipc-handlers";
import { registerEpisodesIpcHandlers } from "../episodes/episodes-ipc-handlers";
import { registerFoldersIpcHandlers } from "../folders/folders-ipc-handlers";
import { registerGoogleAccountIpcHandlers } from "../google-drive/google-account-ipc-handlers";
import { registerHelperProgramsIpcHandlers } from "../helper-programs/helper-programs-ipc-handlers";
import { handlePictureRequests } from "../pictures/picture-protocol";
import { registerMp3LibraryIpcHandlers } from "../mp3-library/mp3-library-ipc-handlers";
import { registerMp3LibrarySyncIpcHandlers } from "../mp3-library-sync/mp3-library-sync-ipc-handlers";
import { registerNetworkTrafficIpcHandlers } from "../network-traffic/network-traffic-ipc-handlers";
import { registerSavedFilesIpcHandlers } from "../saved-files/saved-files-ipc-handlers";
import { registerSettingsIpcHandlers } from "../settings/settings-ipc-handlers";
import { registerSingleLinkIpcHandlers } from "../single-link/single-link-ipc-handlers";
import type { AppServices } from "./app-services";

/**
 * Registers the answers to every request the pages can make, one feature after the other, and to the
 * addresses their pictures come from.
 */
export function registerIpcHandlers(services: AppServices): void {
  registerAppInfoIpcHandlers();
  registerAppUpdatesIpcHandlers(services.appUpdateController);
  registerClipboardIpcHandlers();
  registerBrowserIpcHandlers();
  registerSettingsIpcHandlers(services.settingsStore);
  registerFoldersIpcHandlers(services.appFolders);
  registerHelperProgramsIpcHandlers(services.helperPrograms);
  registerChannelsIpcHandlers(services);
  registerEpisodesIpcHandlers(services);
  registerDownloadsIpcHandlers(services.downloadQueue);
  registerNetworkTrafficIpcHandlers(services.networkTraffic);
  registerSavedFilesIpcHandlers(services.savedFiles);
  registerGoogleAccountIpcHandlers(services.googleAccount);
  registerMp3LibraryIpcHandlers(services.mp3Libraries);
  registerMp3LibrarySyncIpcHandlers(services.libraryTransfers);
  registerSingleLinkIpcHandlers(services.singleLink);
  registerBackupIpcHandlers(services.backup);
  handlePictureRequests(services.pictureCache);
}
