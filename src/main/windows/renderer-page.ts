import type { BrowserWindow } from "electron";
import { join } from "node:path";

/** Set by electron-vite in development: the address of the renderer's dev server (with live reload). */
const DEVELOPMENT_SERVER_URL = process.env["ELECTRON_RENDERER_URL"];

/** Loads a renderer HTML page: from the dev server in development, from the built files otherwise. */
export async function loadRendererPage(
  window: BrowserWindow,
  htmlFileName = "index.html",
): Promise<void> {
  if (DEVELOPMENT_SERVER_URL) {
    await window.loadURL(`${DEVELOPMENT_SERVER_URL}/${htmlFileName}`);
  } else {
    await window.loadFile(join(__dirname, "../renderer", htmlFileName));
  }
}

/** Returns true if a URL belongs to the app's own pages (dev server or built files). */
export function isAppPageUrl(url: string): boolean {
  return DEVELOPMENT_SERVER_URL
    ? url.startsWith(DEVELOPMENT_SERVER_URL)
    : url.startsWith("file://");
}
