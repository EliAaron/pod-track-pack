import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

/** Unit test configuration. Tests live next to the code they test, named `*.test.ts`. */
export default defineConfig({
  resolve: {
    // As in electron.vite.config.ts; `@/...` is for the renderer's code only
    alias: { "@shared": resolve("src/shared"), "@": resolve("src/renderer") },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // Until the first unit test is written, a run without tests is not a failure
    passWithNoTests: true,
  },
});
