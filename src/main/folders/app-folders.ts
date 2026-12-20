import { app } from "electron";
import { join } from "node:path";
import { APP_NAME } from "@shared/app-info/app-name";
import { downloadSettingsSection } from "@shared/downloads/download-settings";
import type { AppFolderPaths } from "@shared/folders/folders-ipc";
import type { SettingsStore } from "../settings/settings-store";

/**
 * The folders the app writes the user's files to: those chosen in Settings, otherwise the defaults (a
 * folder named after the app in the user's Music and Videos folders; in development, inside the app's
 * development data, so trying things out never fills the user's own folders).
 */
export class AppFolders {
  constructor(private readonly settingsStore: SettingsStore) {}

  /** Returns the folder finished MP3 files wait in for the player. */
  getWaitingFolderPath(): string {
    const { waitingFolderPath } = this.settingsStore.loadSection(downloadSettingsSection);
    return waitingFolderPath || this.getDefaultPaths().waitingFolderPath;
  }

  /** Returns the folder video files are saved in. */
  getVideosFolderPath(): string {
    const { videosFolderPath } = this.settingsStore.loadSection(downloadSettingsSection);
    return videosFolderPath || this.getDefaultPaths().videosFolderPath;
  }

  /** Returns the folders used while none is chosen in Settings. */
  getDefaultPaths(): AppFolderPaths {
    return {
      waitingFolderPath: getDefaultFolderPath("music", "waiting"),
      videosFolderPath: getDefaultFolderPath("videos", "videos"),
    };
  }
}

function getDefaultFolderPath(
  userFolder: "music" | "videos",
  developmentFolderName: string,
): string {
  return app.isPackaged
    ? join(app.getPath(userFolder), APP_NAME)
    : join(app.getPath("userData"), developmentFolderName);
}
