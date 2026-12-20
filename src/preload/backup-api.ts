import { ipcRenderer } from "electron";
import {
  BACKUP_CHANNELS,
  type BackupApi,
  type BackupSummary,
  type SavedBackup,
} from "@shared/backup/backup-ipc";
import type { Outcome } from "@shared/ipc/outcome";

/** Renderer side of the backup feature: forwards calls to the main process over IPC. */
export const backupApi: BackupApi = {
  saveBackup: () =>
    ipcRenderer.invoke(BACKUP_CHANNELS.saveBackup) as Promise<Outcome<SavedBackup | null>>,
  restoreBackup: () =>
    ipcRenderer.invoke(BACKUP_CHANNELS.restoreBackup) as Promise<Outcome<BackupSummary | null>>,
};
