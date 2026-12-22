import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/**
 * Whether the app may use the user's sign-in to YouTube in Firefox, where YouTube refuses a video or a
 * list without one (e.g. asking this computer to sign in). Off by default: the refused downloads then wait
 * and are tried again by themselves.
 */
export const youtubeSignInSettingsSection = defineSettingsSection(
  "youtubeSignIn",
  completeObject({
    /** What YouTube refused is tried again with Firefox's sign-in. */
    isFirefoxSignInUsed: z.boolean().catch(false),
  }),
);
