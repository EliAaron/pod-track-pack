import { getPreloadApi } from "./preload-api-access";

/** Puts text on the clipboard, in place of what was there. */
export function copyText(text: string): Promise<void> {
  return getPreloadApi().clipboard.writeText(text);
}
