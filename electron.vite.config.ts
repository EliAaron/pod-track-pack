import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readRegistrationFiles } from "./tools/google-registration.mjs";

/** Import aliases: `@shared/...` works in every process, `@/...` only in the renderer. */
const sharedAlias = { "@shared": resolve("src/shared") };
const rendererAlias = { ...sharedAlias, "@": resolve("src/renderer") };

/** Build configuration for the three Electron parts: main process, preload script, and renderer (UI). */
export default defineConfig({
  main: {
    resolve: { alias: sharedAlias },
    define: {
      // eslint-disable-next-line @typescript-eslint/naming-convention -- the constant that src/main/google-drive/google-registration.ts reads
      BUILT_IN_GOOGLE_REGISTRATION: JSON.stringify(readRegistrationFiles(resolve("."))),
    },
  },
  preload: {
    resolve: { alias: sharedAlias },
  },
  renderer: {
    resolve: { alias: rendererAlias },
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        // One HTML page per window type
        input: {
          mainWindow: resolve("src/renderer/index.html"),
        },
      },
    },
  },
});
