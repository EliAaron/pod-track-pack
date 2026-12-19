import { getPreloadApi } from "./preload-api-access";

/** Returns the app version, e.g. "0.1.0". */
export function getAppVersion(): Promise<string> {
  return getPreloadApi().appInfo.getVersion();
}
