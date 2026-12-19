import type { WebPreferences } from "electron";
import { join } from "node:path";

/** Built preload script, next to the built main process code in `out/`. */
const PRELOAD_SCRIPT_PATH = join(__dirname, "../preload/index.js");

/** Web preferences shared by every app window: an isolated, sandboxed renderer with the app's preload script. */
export function createAppWebPreferences(): WebPreferences {
  return {
    preload: PRELOAD_SCRIPT_PATH,
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: true,
  };
}
