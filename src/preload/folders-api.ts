import { ipcRenderer } from "electron";
import {
  FOLDERS_CHANNELS,
  type AppFolderPaths,
  type FoldersApi,
} from "@shared/folders/folders-ipc";

/** Renderer side of the folders feature: forwards calls to the main process over IPC. */
export const foldersApi: FoldersApi = {
  getDefaultFolders: () =>
    ipcRenderer.invoke(FOLDERS_CHANNELS.getDefaultFolders) as Promise<AppFolderPaths>,
  chooseFolder: (startFolderPath) =>
    ipcRenderer.invoke(FOLDERS_CHANNELS.chooseFolder, startFolderPath) as Promise<string | null>,
  openFolder: (folderPath) =>
    ipcRenderer.invoke(FOLDERS_CHANNELS.openFolder, folderPath) as Promise<void>,
  showFile: (filePath) => ipcRenderer.invoke(FOLDERS_CHANNELS.showFile, filePath) as Promise<void>,
};
