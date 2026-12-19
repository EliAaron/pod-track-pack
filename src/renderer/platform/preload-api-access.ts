import { PRELOAD_API_GLOBAL_NAME, type PreloadApi } from "@shared/preload-api";

/** Returns the API the preload script exposed on `window`. Only platform modules call this. */
export function getPreloadApi(): PreloadApi {
  // Cast: the preload script adds this property at runtime, so TypeScript's `window` type doesn't know it.
  return (window as unknown as Record<typeof PRELOAD_API_GLOBAL_NAME, PreloadApi>)[
    PRELOAD_API_GLOBAL_NAME
  ];
}
