import type { BackupSummary, SavedBackup } from "@shared/backup/backup-ipc";
import type { Outcome } from "@shared/ipc/outcome";
import { getPreloadApi } from "./preload-api-access";

/**
 * Saves the channels and the list of what was downloaded or hidden to a file the user chooses. Returns
 * what was saved; null when no file was chosen.
 */
export function saveBackup(): Promise<Outcome<SavedBackup | null>> {
  return getPreloadApi().backup.saveBackup();
}

/**
 * Brings back a backup file the user chooses: its channels replace the current ones, and what it
 * remembers is added. Returns what it held; null when no file was chosen.
 */
export function restoreBackup(): Promise<Outcome<BackupSummary | null>> {
  return getPreloadApi().backup.restoreBackup();
}
