import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { join } from "node:path";
import { APP_NAME } from "@shared/app-info/app-name";
import { BACKUP_CHANNELS } from "@shared/backup/backup-ipc";
import { toOutcome } from "../ipc/outcome";
import type { Backup } from "./backup";

/** The kind of file the Windows dialogs offer for a backup. */
const BACKUP_FILE_FILTERS: Electron.FileFilter[] = [{ name: "Backup", extensions: ["json"] }];

/** Registers the main-process handlers for the backup feature. */
export function registerBackupIpcHandlers(backup: Backup): void {
  ipcMain.handle(BACKUP_CHANNELS.saveBackup, (event) =>
    toOutcome(async () => {
      const filePath = await chooseFileToSave(BrowserWindow.fromWebContents(event.sender));
      return filePath === null ? null : { filePath, ...(await backup.saveTo(filePath)) };
    }),
  );
  ipcMain.handle(BACKUP_CHANNELS.restoreBackup, (event) =>
    toOutcome(async () => {
      const filePath = await chooseFileToOpen(BrowserWindow.fromWebContents(event.sender));
      return filePath === null ? null : backup.restoreFrom(filePath);
    }),
  );
}

/** Shows the Windows dialog for saving a file; returns the chosen path, or null when none was chosen. */
async function chooseFileToSave(parentWindow: BrowserWindow | null): Promise<string | null> {
  const options: Electron.SaveDialogOptions = {
    title: "Save a backup",
    defaultPath: join(app.getPath("documents"), createDefaultFileName(new Date())),
    filters: BACKUP_FILE_FILTERS,
  };
  const result = parentWindow
    ? await dialog.showSaveDialog(parentWindow, options)
    : await dialog.showSaveDialog(options);
  return result.canceled || !result.filePath ? null : result.filePath;
}

/** Shows the Windows dialog for opening a file; returns the chosen path, or null when none was chosen. */
async function chooseFileToOpen(parentWindow: BrowserWindow | null): Promise<string | null> {
  const options: Electron.OpenDialogOptions = {
    title: "Bring a backup back",
    defaultPath: app.getPath("documents"),
    filters: BACKUP_FILE_FILTERS,
    properties: ["openFile"],
  };
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? null : (result.filePaths[0] ?? null);
}

/** Returns the name offered for a backup saved on a day, e.g. "PodTrackPack backup 2026-12-20.json". */
function createDefaultFileName(day: Date): string {
  const dayText = [day.getFullYear(), day.getMonth() + 1, day.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
  return `${APP_NAME} backup ${dayText}.json`;
}
