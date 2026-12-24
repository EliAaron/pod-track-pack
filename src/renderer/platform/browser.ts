import { getPreloadApi } from "./preload-api-access";

/** Opens a web link (http or https) in the user's browser. */
export function openLinkInBrowser(url: string): Promise<void> {
  return getPreloadApi().browser.openLink(url);
}
