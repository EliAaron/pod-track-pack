import { app } from "electron";
import { autoUpdater, type ProgressInfo, type UpdateInfo } from "electron-updater";
import { APP_NAME } from "@shared/app-info/app-name";
import { appUpdateSettingsSection } from "@shared/app-updates/app-update-settings";
import type {
  AppUpdateStatus,
  NewerVersion,
  UpdateProblem,
  UpdatesUnavailableReason,
} from "@shared/app-updates/app-updates-ipc";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { isConnectionFailure } from "../network/connection-failure";
import type { SettingsStore } from "../settings/settings-store";
import { readReleaseNotesText } from "./release-notes-text";
import { findUpdateSource } from "./update-source";

/** The first look for a newer version comes this long after start-up, so it never slows the start. */
const FIRST_CHECK_DELAY_MILLISECONDS = 60 * 1000;

/** Then it looks again this often, for an app left running for days. */
const CHECK_INTERVAL_MILLISECONDS = 4 * 60 * 60 * 1000;

/** What the updater's error says when no version has been released yet. */
const NO_RELEASES_PATTERN = /ERR_UPDATER_NO_PUBLISHED_VERSIONS|No published versions/i;

/** What the updater's error says when the newest release has no latest.yml (it didn't finish). */
const INCOMPLETE_RELEASE_PATTERN = /latest\.yml|ERR_UPDATER_CHANNEL_FILE_NOT_FOUND/i;

/**
 * Keeps the app up to date through `electron-updater`, the standard updater of Electron apps, as the
 * setting says: it looks for a newer version a minute after start-up and every few hours (unless updates
 * are checked by hand), and always when asked; it downloads one in the background at once, or when
 * asked; a downloaded version installs when the app quits, or at once on "Restart now". The versions are
 * the releases of the app's GitHub repository (see `findUpdateSource`). Only an installed app updates:
 * not the development app or the portable exe. Its status is followed by the pages.
 */
export class AppUpdateController {
  private status: AppUpdateStatus = { state: "idle" };
  private readonly statusListeners = new Set<(status: AppUpdateStatus) => void>();

  constructor(private readonly settingsStore: SettingsStore) {}

  /** Starts looking for updates, where this copy of the app can be updated. */
  start(): void {
    const unavailableReason = findUnavailableReason();
    if (unavailableReason) {
      this.setStatus({ state: "unavailable", reason: unavailableReason });
      return;
    }
    autoUpdater.autoInstallOnAppQuit = true;
    // The installer holds the whole app (not a small one that downloads it)
    autoUpdater.disableWebInstaller = true;
    autoUpdater.setFeedURL(findUpdateSource());
    this.followUpdater();
    this.followSetting();
    setTimeout(() => this.checkByItself(), FIRST_CHECK_DELAY_MILLISECONDS);
    setInterval(() => this.checkByItself(), CHECK_INTERVAL_MILLISECONDS);
  }

  getStatus(): AppUpdateStatus {
    return this.status;
  }

  subscribeToStatus(listener: (status: AppUpdateStatus) => void): Unsubscribe {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  /** Looks for a newer version now, unless updates are unavailable or one is already found. */
  checkNow(): void {
    const { state } = this.status;
    if (
      state === "unavailable" ||
      state === "checking" ||
      state === "downloading" ||
      state === "ready"
    ) {
      return;
    }
    // Its outcome comes through the updater's events (see `followUpdater`), failures too
    autoUpdater
      .checkForUpdates()
      .then((result) => result?.downloadPromise?.catch(() => {}))
      .catch(() => {});
  }

  /** Downloads the newer version found, while one waits to be. */
  download(): void {
    if (this.status.state === "available") {
      this.setStatus({ ...this.status, state: "downloading", percent: 0 });
      autoUpdater.downloadUpdate().catch(() => {});
    }
  }

  /** Quits, installs the downloaded version, and starts the app again; only while one is ready. */
  restartToUpdate(): void {
    if (this.status.state === "ready") {
      autoUpdater.quitAndInstall(true, true);
    }
  }

  /** Looks for a newer version unless updates are checked by hand only. */
  private checkByItself(): void {
    if (isInstalledAutomatically(this.settingsStore)) {
      this.checkNow();
    }
  }

  /** Downloads a newer version at once only while updates install automatically; follows the setting. */
  private followSetting(): void {
    const applySetting = () => {
      autoUpdater.autoDownload = isInstalledAutomatically(this.settingsStore);
    };
    applySetting();
    this.settingsStore.onSectionSaved(appUpdateSettingsSection.name, applySetting);
  }

  /** Turns the updater's events into the status. */
  private followUpdater(): void {
    autoUpdater.on("checking-for-update", () => this.setStatus({ state: "checking" }));
    autoUpdater.on("update-not-available", () =>
      this.setStatus({ state: "upToDate", checkedAtMilliseconds: Date.now() }),
    );
    autoUpdater.on("update-available", (info: UpdateInfo) =>
      this.setStatus(
        autoUpdater.autoDownload
          ? { state: "downloading", percent: 0, ...describeVersion(info) }
          : { state: "available", ...describeVersion(info) },
      ),
    );
    autoUpdater.on("download-progress", (progress: ProgressInfo) => this.followDownload(progress));
    autoUpdater.on("update-downloaded", (info: UpdateInfo) =>
      this.setStatus({ state: "ready", ...describeVersion(info) }),
    );
    autoUpdater.on("error", (error: Error) => {
      console.error(`Looking for a ${APP_NAME} update failed.`, error);
      this.setStatus({ state: "failed", problem: describeProblem(error) });
    });
  }

  /** Moves the download's share on, in whole percents (the updater reports far more often). */
  private followDownload(progress: ProgressInfo): void {
    const percent = Math.floor(progress.percent);
    if (this.status.state === "downloading" && percent !== this.status.percent) {
      this.setStatus({ ...this.status, percent });
    }
  }

  private setStatus(status: AppUpdateStatus): void {
    this.status = status;
    for (const listener of [...this.statusListeners]) {
      listener(status);
    }
  }
}

function isInstalledAutomatically(settingsStore: SettingsStore): boolean {
  return settingsStore.loadSection(appUpdateSettingsSection).isInstalledAutomatically;
}

/** Why this copy of the app can't be updated, or null if it can (it was installed). */
function findUnavailableReason(): UpdatesUnavailableReason | null {
  if (!app.isPackaged) {
    return "development";
  }
  // Set by the portable exe as it unpacks itself
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return "portable";
  }
  return null;
}

function describeVersion(info: UpdateInfo): NewerVersion {
  return { version: info.version, releaseNotes: readReleaseNotesText(info.releaseNotes) };
}

/** What went wrong, as the pages tell it. */
function describeProblem(error: Error): UpdateProblem {
  if (isConnectionFailure(error)) {
    return "unreachable";
  }
  if (NO_RELEASES_PATTERN.test(error.message)) {
    return "noReleases";
  }
  return INCOMPLETE_RELEASE_PATTERN.test(error.message) ? "incompleteRelease" : "failed";
}
