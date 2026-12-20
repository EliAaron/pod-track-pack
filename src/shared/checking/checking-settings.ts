import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/** The settings of checking the sources. */
export const checkingSettingsSection = defineSettingsSection(
  "checking",
  completeObject({
    /** The sources are asked for new episodes when the app starts. */
    isCheckedAtStart: z.boolean().catch(true),
  }),
);
