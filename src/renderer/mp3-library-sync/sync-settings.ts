import { z } from "zod";
import {
  SYNC_DIRECTIONS,
  SYNC_SCOPES,
  type SyncDirection,
  type SyncScope,
} from "@shared/mp3-library-sync/sync-plan";
import { completeObject, oneOfSetting } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/** The Sync page's choices, remembered between runs. */
export const MP3_LIBRARY_SYNC_SETTINGS = defineSettingsSection(
  "mp3LibrarySync",
  completeObject({
    /** The id of the library at the left; empty until one was chosen. */
    leftLibraryId: z.string().catch(""),
    /** The id of the library at the right; empty until one was chosen. */
    rightLibraryId: z.string().catch(""),
    direction: oneOfSetting<SyncDirection>(SYNC_DIRECTIONS, "both"),
    scope: oneOfSetting<SyncScope>(SYNC_SCOPES, "sharedChannels"),
    areDeletionsSynced: z.boolean().catch(false),
  }),
);
