import { app } from "electron";
import { join } from "node:path";
import { APP_NAME } from "@shared/app-info/app-name";
import { downloadSettingsSection } from "@shared/downloads/download-settings";
import type { AppFolderPaths } from "@shared/folders/folders-ipc";
import { PlainFailure } from "../failures/plain-failure";
import { isFolderOrBelow } from "../files/folder-relations";
import type { SettingsStore } from "../settings/settings-store";

/**
 * The folders the app writes the user's files to: those chosen in Settings, otherwise the defaults
 * (folders named after the app in the user's Music, Videos, and Downloads folders; in development, inside
 * the app's development data, so trying things out never fills the user's own folders).
 */
export class AppFolders {
  constructor(private readonly settingsStore: SettingsStore) {}

  /** Returns the folder finished MP3 files wait in for the MP3 library. */
  getWaitingFolderPath(): string {
    const { waitingFolderPath } = this.settingsStore.loadSection(downloadSettingsSection);
    return waitingFolderPath || this.getDefaultPaths().waitingFolderPath;
  }

  /**
   * Returns the folder audio files of their own (not for the MP3 library) are saved in. Fails plainly
   * where it is the waiting folder or lies inside it, whose files would go to the MP3 library.
   */
  getAudioFolderPath(): string {
    const { audioFolderPath } = this.settingsStore.loadSection(downloadSettingsSection);
    const folderPath = audioFolderPath || this.getDefaultPaths().audioFolderPath;
    this.requireOutsideWaitingFolder(folderPath, "audio folder");
    return folderPath;
  }

  /**
   * Returns the folder the files of other links are saved in. Fails plainly where it is the waiting folder
   * or lies inside it, as the audio folder does.
   */
  getFilesFolderPath(): string {
    const { filesFolderPath } = this.settingsStore.loadSection(downloadSettingsSection);
    const folderPath = filesFolderPath || this.getDefaultPaths().filesFolderPath;
    this.requireOutsideWaitingFolder(folderPath, "folder of other files");
    return folderPath;
  }

  /** Returns the folder video files are saved in. */
  getVideosFolderPath(): string {
    const { videosFolderPath } = this.settingsStore.loadSection(downloadSettingsSection);
    return videosFolderPath || this.getDefaultPaths().videosFolderPath;
  }

  /** Returns the folders used while none is chosen in Settings. */
  getDefaultPaths(): AppFolderPaths {
    return {
      waitingFolderPath: getDefaultFolderPath("music", APP_NAME, "waiting"),
      audioFolderPath: getDefaultFolderPath("music", `${APP_NAME} audio`, "audio"),
      videosFolderPath: getDefaultFolderPath("videos", APP_NAME, "videos"),
      filesFolderPath: getDefaultFolderPath("downloads", APP_NAME, "files"),
    };
  }

  /** Fails plainly for a folder that is the waiting folder or lies inside it. */
  private requireOutsideWaitingFolder(folderPath: string, folderNoun: string): void {
    if (isFolderOrBelow(this.getWaitingFolderPath(), folderPath)) {
      throw new PlainFailure(
        `The ${folderNoun} is inside the Files to send folder. Choose another one in Settings.`,
      );
    }
  }
}

function getDefaultFolderPath(
  userFolder: "music" | "videos" | "downloads",
  folderName: string,
  developmentFolderName: string,
): string {
  return app.isPackaged
    ? join(app.getPath(userFolder), folderName)
    : join(app.getPath("userData"), developmentFolderName);
}
