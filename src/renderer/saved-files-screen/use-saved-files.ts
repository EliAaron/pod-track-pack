import { useEffect } from "react";
import type { SavedFile } from "@shared/saved-files/saved-files-ipc";
import { useIsWindowVisible } from "@/hooks/use-is-window-visible";
import { useActiveMainWindowScreen } from "@/main-window-state/main-window-screens";
import { refreshSavedFiles, subscribeToSavedFiles } from "@/platform/saved-files";
import { createFollowedStatus } from "@/state/followed-status";

/** How often it is looked again, while the screen shows, which files are still there. */
const REFRESH_INTERVAL_MILLISECONDS = 5000;

const followedSavedFiles = createFollowedStatus<readonly SavedFile[]>(subscribeToSavedFiles, []);

/** Returns true once the saved files have arrived from the main process. */
export const useHaveSavedFilesArrived = followedSavedFiles.useHasArrived;

/**
 * Returns the saved files that are where they were saved, the latest first; while the Saved files screen
 * shows, it is looked again every few seconds which are.
 */
export function useSavedFiles(): readonly SavedFile[] {
  const isShown = useActiveMainWindowScreen() === "savedFiles";
  const isFollowed = useIsWindowVisible() && isShown;
  useEffect(() => {
    if (!isFollowed) {
      return undefined;
    }
    const refresh = () => {
      refreshSavedFiles().catch((error: unknown) =>
        console.error("Could not look for the saved files.", error),
      );
    };
    refresh();
    const timer = setInterval(refresh, REFRESH_INTERVAL_MILLISECONDS);
    return () => clearInterval(timer);
  }, [isFollowed]);
  return followedSavedFiles.useStatus();
}
