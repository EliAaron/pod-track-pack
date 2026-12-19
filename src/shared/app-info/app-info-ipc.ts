/** IPC channel names for the app-info feature. */
export const APP_INFO_CHANNELS = {
  getVersion: "app-info:get-version",
} as const;

/** General information about the running app, available to the renderer. */
export interface AppInfoApi {
  /** Returns the app version from `package.json`, e.g. "0.1.0". */
  getVersion(): Promise<string>;
}
