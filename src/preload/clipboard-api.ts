import { ipcRenderer } from "electron";
import { CLIPBOARD_CHANNELS, type ClipboardApi } from "@shared/clipboard/clipboard-ipc";

/** Renderer side of the clipboard feature: forwards calls to the main process over IPC. */
export const clipboardApi: ClipboardApi = {
  writeText: (text) => ipcRenderer.invoke(CLIPBOARD_CHANNELS.writeText, text) as Promise<void>,
};
