import { clipboard, ipcMain } from "electron";
import { z } from "zod";
import { CLIPBOARD_CHANNELS } from "@shared/clipboard/clipboard-ipc";

/** Answers the pages' requests to put text on the clipboard. */
export function registerClipboardIpcHandlers(): void {
  ipcMain.handle(CLIPBOARD_CHANNELS.writeText, (_event, text: unknown) =>
    clipboard.writeText(z.string().parse(text)),
  );
}
