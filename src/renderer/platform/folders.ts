import type { AppFolderPaths } from "@shared/folders/folders-ipc";
import { getPreloadApi } from "./preload-api-access";

/** Returns the folders the app writes to while none is chosen in Settings. */
export function getDefaultFolders(): Promise<AppFolderPaths> {
  return getPreloadApi().folders.getDefaultFolders();
}

/** Lets the user choose a folder in a Windows dialog; null when none was chosen. */
export function chooseFolder(startFolderPath: string): Promise<string | null> {
  return getPreloadApi().folders.chooseFolder(startFolderPath);
}

/** Shows a folder in Windows Explorer. */
export function openFolder(folderPath: string): Promise<void> {
  return getPreloadApi().folders.openFolder(folderPath);
}

/** Shows a file in Windows Explorer, selected in its folder. */
export function showFileInFolder(filePath: string): Promise<void> {
  return getPreloadApi().folders.showFile(filePath);
}
