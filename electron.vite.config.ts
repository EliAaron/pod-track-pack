import { resolve } from "node:path";
import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/** Import aliases: `@shared/...` works in every process, `@/...` only in the renderer. */
const sharedAlias = { "@shared": resolve("src/shared") };
const rendererAlias = { ...sharedAlias, "@": resolve("src/renderer") };

/** Build configuration for the three Electron parts: main process, preload script, and renderer (UI). */
export default defineConfig({
  main: {
    resolve: { alias: sharedAlias },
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
