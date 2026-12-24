import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/** The settings of the app's own updates, read by the main window and the main process. */
export const appUpdateSettingsSection = defineSettingsSection(
  "appUpdates",
  completeObject({
    /**
     * The app looks for newer versions by itself, downloads one in the background, and installs it when
     * the app quits. Off: only when "Check for updates" is clicked.
     */
    isInstalledAutomatically: z.boolean().catch(true),
  }),
);
