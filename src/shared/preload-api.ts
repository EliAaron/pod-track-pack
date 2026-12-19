import type { AppInfoApi } from "@shared/app-info/app-info-ipc";

/** Name of the global object the preload script exposes to the renderer (`window.api`). */
export const PRELOAD_API_GLOBAL_NAME = "api";

/**
 * Everything the preload script exposes to the renderer, one entry per feature.
 * Only the renderer's platform layer (`src/renderer/platform/`) uses it.
 */
export interface PreloadApi {
  appInfo: AppInfoApi;
}
