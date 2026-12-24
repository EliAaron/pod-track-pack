import type { Unsubscribe } from "@shared/ipc/subscription";

/** IPC channel names for the app's own updates. */
export const APP_UPDATES_CHANNELS = {
  requestStatus: "app-updates:request-status",
  statusChanged: "app-updates:status-changed",
  checkNow: "app-updates:check-now",
  download: "app-updates:download",
  restartToUpdate: "app-updates:restart-to-update",
  readInstallation: "app-updates:read-installation",
} as const;

/** Why this copy of the app never looks for updates. */
export type UpdatesUnavailableReason =
  /** The development app (`npm run dev`, `npm run preview`): it isn't installed. */
  | "development"
  /** The portable exe: it has no installation to update. */
  | "portable";

/** Why the last look for updates (or a download) failed. */
export type UpdateProblem =
  /** No answer came at all (no internet, or the server not found). */
  | "unreachable"
  /** No version has been released yet. */
  | "noReleases"
  /** The newest release has no `latest.yml` (a release that didn't finish): there is nothing to read yet. */
  | "incompleteRelease"
  /** Anything else (e.g. a broken download). */
  | "failed";

/** A newer version: its number, and what's new in it (plain text, empty if its release says nothing). */
export interface NewerVersion {
  version: string;
  releaseNotes: string;
}

/** Where the app's updates are at. */
export type AppUpdateStatus =
  | { state: "unavailable"; reason: UpdatesUnavailableReason }
  /** Not looked yet (the first look comes a little after start-up, unless updates are checked by hand). */
  | { state: "idle" }
  | { state: "checking" }
  /** The newest version runs; when it was last checked (milliseconds since 1970). */
  | { state: "upToDate"; checkedAtMilliseconds: number }
  /** A newer version was found and waits to be downloaded (when updates are checked by hand). */
  | ({ state: "available" } & NewerVersion)
  /** A newer version is coming down; how much of it so far (0 to 100). */
  | ({ state: "downloading"; percent: number } & NewerVersion)
  /** A newer version is downloaded: it installs when the app quits, or at once on a restart. */
  | ({ state: "ready" } & NewerVersion)
  | { state: "failed"; problem: UpdateProblem };

/** How the app is installed, as far as its updates are concerned. */
export interface AppInstallation {
  /** Installed for all users (in Program Files): Windows asks for permission as each update installs. */
  isForAllUsers: boolean;
}

/** The pages' side of the app's updates. */
export interface AppUpdatesApi {
  /** Calls the listener with the update status whenever it changes, starting with the current one. */
  subscribeToStatus(listener: (status: AppUpdateStatus) => void): Unsubscribe;

  /** Looks for a newer version now (it downloads by itself if updates install automatically). */
  checkNow(): void;

  /** Downloads the newer version found (it installs when the app quits, or on a restart). */
  download(): void;

  /** Quits and installs the downloaded version, then starts the app again (only while one is ready). */
  restartToUpdate(): void;

  readInstallation(): Promise<AppInstallation>;
}
