import { webContents } from "electron";

/** Sends an event to every page of the app (see `subscribeToMainProcessEvents` in the preload script). */
export function sendToAllPages(channel: string, value?: unknown): void {
  for (const page of webContents.getAllWebContents()) {
    if (!page.isDestroyed()) {
      page.send(channel, value);
    }
  }
}
