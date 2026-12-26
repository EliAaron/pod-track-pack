import { powerSaveBlocker } from "electron";
import { isDownloadActive, type DownloadsStatus } from "@shared/downloads/download";
import type { Mp3LibrariesStatus } from "@shared/mp3-library/mp3-library";
import { keepAwakeSettingsSection } from "@shared/power/keep-awake-settings";
import type { Unsubscribe } from "@shared/ipc/subscription";
import type { SettingsStore } from "../settings/settings-store";

/** A part of the app whose work the computer is kept awake for. */
interface WorkingPart<TStatus> {
  getStatus(): TStatus;
  subscribeToStatus(listener: (status: TStatus) => void): Unsubscribe;
}

/** What the keeping awake goes by. */
interface KeepAwakeDependencies {
  settingsStore: SettingsStore;
  downloadQueue: WorkingPart<DownloadsStatus>;
  mp3Libraries: WorkingPart<Mp3LibrariesStatus>;
}

/**
 * Keeps the computer from falling asleep, where the setting says so, while a download runs or waits for
 * its turn (not a paused or held one), and while files are sent to an MP3 library, copied from another one,
 * or organized in it. The screen may still turn off, and closing the lid or the Sleep button still work.
 */
export function keepAwakeWhileWorking({
  settingsStore,
  downloadQueue,
  mp3Libraries,
}: KeepAwakeDependencies): void {
  let isDownloading = false;
  let isChangingMp3Library = false;
  let blockerId: number | null = null;
  const update = () => {
    const { isKeptAwakeWhileWorking } = settingsStore.loadSection(keepAwakeSettingsSection);
    const isKeptAwake = isKeptAwakeWhileWorking && (isDownloading || isChangingMp3Library);
    if (isKeptAwake) {
      blockerId ??= powerSaveBlocker.start("prevent-app-suspension");
    } else if (blockerId !== null) {
      powerSaveBlocker.stop(blockerId);
      blockerId = null;
    }
  };
  downloadQueue.subscribeToStatus(({ downloads }) => {
    isDownloading = downloads.some(isDownloadActive);
    update();
  });
  mp3Libraries.subscribeToStatus(({ libraries }) => {
    isChangingMp3Library = libraries.some(
      ({ sending, organizing, transfer }) =>
        sending !== null || organizing !== null || transfer !== null,
    );
    update();
  });
  settingsStore.onSectionSaved(keepAwakeSettingsSection.name, update);
}
