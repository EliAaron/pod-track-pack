import type { WebContents } from "electron";
import { isAppPageUrl } from "./renderer-page";

/** Prevents a window from opening new windows or navigating away from the app's own pages. */
export function restrictNavigation(webContents: WebContents): void {
  webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  webContents.on("will-navigate", (event, url) => {
    if (!isAppPageUrl(url)) {
      event.preventDefault();
    }
  });
}
