import { useEffect, useState } from "react";
import type { AppUpdateStatus } from "@shared/app-updates/app-updates-ipc";
import { readAppInstallation, subscribeToAppUpdateStatus } from "@/platform/app-updates";
import { createFollowedStatus } from "@/state/followed-status";

const appUpdateStatus = createFollowedStatus<AppUpdateStatus>(subscribeToAppUpdateStatus, {
  state: "idle",
});

/** Returns where the app's updates are at. */
export const useAppUpdateStatus = appUpdateStatus.useStatus;

/** Returns true once it is known that the app is installed for all users (in Program Files). */
export function useIsInstalledForAllUsers(): boolean {
  const [isForAllUsers, setIsForAllUsers] = useState(false);

  // Asked once, when the component first shows
  useEffect(() => {
    readAppInstallation()
      .then((installation) => setIsForAllUsers(installation.isForAllUsers))
      .catch((error: unknown) => console.error("Could not read how the app is installed.", error));
  }, []);

  return isForAllUsers;
}
