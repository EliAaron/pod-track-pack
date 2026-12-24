import type { AppInstallation, AppUpdateStatus } from "@shared/app-updates/app-updates-ipc";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with the app's update status, now and whenever it changes. */
export function subscribeToAppUpdateStatus(
  listener: (status: AppUpdateStatus) => void,
): Unsubscribe {
  return getPreloadApi().appUpdates.subscribeToStatus(listener);
}

/** Looks for a newer version of the app now. */
export function checkForAppUpdate(): void {
  getPreloadApi().appUpdates.checkNow();
}

/** Downloads the newer version found. */
export function downloadAppUpdate(): void {
  getPreloadApi().appUpdates.download();
}

/** Quits, installs the downloaded version, and starts the app again. */
export function restartToUpdate(): void {
  getPreloadApi().appUpdates.restartToUpdate();
}

/** Returns how the app is installed, as far as its updates are concerned. */
export function readAppInstallation(): Promise<AppInstallation> {
  return getPreloadApi().appUpdates.readInstallation();
}
