import { setTimeout as wait } from "node:timers/promises";
import { checkingSettingsSection } from "@shared/checking/checking-settings";
import { removeLeftoverUnfinishedFiles } from "../downloads/sound-file-placement";
import { downloadNewEpisodesAutomatically } from "../episodes/automatic-downloads";
import { keepAwakeWhileWorking } from "../power/keep-awake-while-working";
import type { AppServices } from "./app-services";

/** The longest the app's quit waits for the running downloads to stop. */
const LONGEST_QUIT_WAIT_MILLISECONDS = 3000;

/**
 * Starts what the app does without being asked: clearing what an earlier run left unfinished, looking
 * for the MP3 libraries, copying the new files of those set to it to another one, carrying on with the
 * downloads an earlier run left unfinished, checking the sources at start (a setting), downloading the new
 * episodes of the channels set to it after every check, keeping the computer awake meanwhile (a setting), and
 * keeping the helper programs and the app itself current.
 */
export function startBackgroundWork(services: AppServices): void {
  const { settingsStore, sourceChecker, downloadQueue } = services;
  void removeLeftoverUnfinishedFiles(services.appFolders.getWaitingFolderPath());
  keepAwakeWhileWorking(services);
  services.mp3Libraries.start();
  services.automaticCopier.start();
  void services.savedFiles.start();
  downloadQueue.start();
  sourceChecker.subscribeToFinishedChecks(() =>
    downloadNewEpisodesAutomatically({
      ...services,
      getDownloads: () => downloadQueue.getStatus().downloads,
    }),
  );
  if (settingsStore.loadSection(checkingSettingsSection).isCheckedAtStart) {
    void sourceChecker.checkAll();
  }
  void services.helperPrograms.updateOutdatedPrograms();
  services.appUpdateController.start();
}

/**
 * Stops what is under way, for the app's quit: the requests to the sources are given up, and the running
 * downloads stopped, to be carried on in the next run. Ends once the downloads have stopped, or after a
 * few seconds at the latest.
 */
export async function stopBackgroundWork(services: AppServices): Promise<void> {
  services.sourceChecker.stop();
  services.sourcePreviews.stop();
  services.singleLink.stop();
  await Promise.race([services.downloadQueue.stop(), wait(LONGEST_QUIT_WAIT_MILLISECONDS)]);
}
