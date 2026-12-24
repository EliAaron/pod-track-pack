import { ipcMain, shell } from "electron";
import { z } from "zod";
import { BROWSER_CHANNELS } from "@shared/browser/browser-ipc";

/** The kinds of link handed to the browser: web pages alone, never a file or another program's link. */
const WEB_LINK_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);

/** Answers the pages' requests to open a web link in the user's browser. */
export function registerBrowserIpcHandlers(): void {
  ipcMain.handle(BROWSER_CHANNELS.openLink, (_event, url: unknown) =>
    shell.openExternal(requireWebLink(z.string().parse(url))),
  );
}

/** Returns a web link as its address is written out in full; throws for anything else. */
function requireWebLink(url: string): string {
  if (!URL.canParse(url) || !WEB_LINK_PROTOCOLS.has(new URL(url).protocol)) {
    throw new RangeError("Only a web link (http or https) is opened in the browser.");
  }
  return new URL(url).href;
}
