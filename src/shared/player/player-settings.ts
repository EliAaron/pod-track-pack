import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/**
 * How finished downloads are sent to the player. The pages change these; the main process reads them
 * whenever it sends.
 */
export const playerSendingSettingsSection = defineSettingsSection(
  "playerSending",
  completeObject({
    /** With the player plugged in, finished downloads are sent without being asked. */
    isSentAutomatically: z.boolean().catch(false),
    /** A file's copy on the computer is removed once its copy on the player was checked. */
    isComputerCopyRemoved: z.boolean().catch(true),
  }),
);
