import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/** Whether the app keeps the computer from falling asleep while it works. */
export const keepAwakeSettingsSection = defineSettingsSection(
  "keepAwake",
  completeObject({
    /** No sleep while files are downloaded, sent to the MP3 library, or organized in it. */
    isKeptAwakeWhileWorking: z.boolean().catch(true),
  }),
);
