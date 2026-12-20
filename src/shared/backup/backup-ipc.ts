import type { Outcome } from "@shared/ipc/outcome";

/** IPC channel names of the backup feature. */
export const BACKUP_CHANNELS = {
  saveBackup: "backup:save-backup",
  restoreBackup: "backup:restore-backup",
} as const;

/** What a backup holds, in numbers. */
export interface BackupSummary {
  channelCount: number;
  /** The episodes remembered as downloaded or hidden. */
  rememberedEpisodeCount: number;
}

/** A backup that was saved. */
export interface SavedBackup extends BackupSummary {
  filePath: string;
}

/**
 * API of the backup feature, exposed to the renderer by the preload script. A request fails with a plain
 * reason the user can read.
 */
export interface BackupApi {
  /**
   * Lets the user choose a file in a Windows dialog and saves the channels and the list of what was
   * downloaded or hidden to it. Returns what was saved; null when the dialog was closed without choosing.
   */
  saveBackup(): Promise<Outcome<SavedBackup | null>>;

  /**
   * Lets the user choose a backup file in a Windows dialog and brings it back: its channels replace the
   * current ones, and what it remembers as downloaded or hidden is added to what is remembered. Returns
   * what the backup held; null when the dialog was closed without choosing.
   */
  restoreBackup(): Promise<Outcome<BackupSummary | null>>;
}
