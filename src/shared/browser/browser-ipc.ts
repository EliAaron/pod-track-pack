/** IPC channel names for the browser feature. */
export const BROWSER_CHANNELS = {
  openLink: "browser:open-link",
} as const;

/** The user's web browser, available to the renderer for opening pages in. */
export interface BrowserApi {
  /** Opens a web link (http or https) in the user's browser. Fails for any other kind of link. */
  openLink(url: string): Promise<void>;
}
