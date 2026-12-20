import { BrowserWindow, dialog, ipcMain, shell } from "electron";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { FOLDERS_CHANNELS } from "@shared/folders/folders-ipc";
import { requireNonEmptyString } from "../ipc/ipc-argument-validation";
import type { AppFolders } from "./app-folders";

/** Registers the main-process handlers for the folders feature. */
export function registerFoldersIpcHandlers(appFolders: AppFolders): void {
  ipcMain.handle(FOLDERS_CHANNELS.getDefaultFolders, () => appFolders.getDefaultPaths());
  ipcMain.handle(FOLDERS_CHANNELS.chooseFolder, (event, startFolderPath: unknown) =>
    chooseFolder(
      BrowserWindow.fromWebContents(event.sender),
      typeof startFolderPath === "string" ? startFolderPath : "",
    ),
  );
  ipcMain.handle(FOLDERS_CHANNELS.openFolder, (_event, folderPath: unknown) =>
    openFolder(requireNonEmptyString(folderPath, "folderPath")),
  );
  ipcMain.handle(FOLDERS_CHANNELS.showFile, (_event, filePath: unknown) =>
    shell.showItemInFolder(requireNonEmptyString(filePath, "filePath")),
  );
}

/** Shows the Windows dialog for choosing a folder; returns the chosen path, or null when none was chosen. */
async function chooseFolder(
  parentWindow: BrowserWindow | null,
  startFolderPath: string,
): Promise<string | null> {
  const options: Electron.OpenDialogOptions = {
    defaultPath: existsSync(startFolderPath) ? startFolderPath : undefined,
    properties: ["openDirectory", "createDirectory"],
  };
  const result = parentWindow
    ? await dialog.showOpenDialog(parentWindow, options)
    : await dialog.showOpenDialog(options);
  return result.canceled ? null : (result.filePaths[0] ?? null);
}

/**
 * Shows a folder in Windows Explorer, creating it first when it doesn't exist yet. Only a folder is
 * opened: a path to anything else (a program, a document) is refused.
 */
async function openFolder(folderPath: string): Promise<void> {
  mkdirSync(folderPath, { recursive: true });
  if (!statSync(folderPath).isDirectory()) {
    throw new Error(`"${folderPath}" is not a folder.`);
  }
  const failureMessage = await shell.openPath(folderPath);
  if (failureMessage) {
    throw new Error(failureMessage);
  }
}
