import { z } from "zod";
import { mp3LibrarySendingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import {
  createSendWhenReadyMarks,
  type SendWhenReadyMarks,
} from "@shared/mp3-library/send-when-ready";
import { completeObject, listOfValid } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";

const KEY_SCHEMA = z.string().min(1);

/** The marks as they are kept (see `SendWhenReadyMarks`). Only the main process reads and writes them. */
const SEND_WHEN_READY_SETTINGS = defineSettingsSection(
  "mp3LibrarySendWhenReady",
  completeObject({
    isMarkedByDefault: z.boolean().catch(false),
    exceptions: completeObject({
      relativePaths: listOfValid(KEY_SCHEMA).catch([]),
      downloadIds: listOfValid(KEY_SCHEMA).catch([]),
    }),
  }),
);

/**
 * Keeps which of the files to send are marked "Send when ready" between the app's runs. The
 * `Send automatically` setting is the default of every file's mark: switching it marks them all, or none.
 */
export class SendWhenReadyRecord {
  constructor(private readonly settingsStore: SettingsStore) {}

  /** Returns the marks as they hold now: every file's is the default once the setting was switched. */
  read(): SendWhenReadyMarks {
    const { isSentAutomatically } = this.settingsStore.loadSection(
      mp3LibrarySendingSettingsSection,
    );
    const keptMarks = this.settingsStore.loadSection(SEND_WHEN_READY_SETTINGS);
    return keptMarks.isMarkedByDefault === isSentAutomatically
      ? keptMarks
      : createSendWhenReadyMarks(isSentAutomatically);
  }

  /** Changes the marks from what they are now, keeps them, and returns them. */
  change(changeMarks: (marks: SendWhenReadyMarks) => SendWhenReadyMarks): SendWhenReadyMarks {
    const marks = changeMarks(this.read());
    const keptMarks = this.settingsStore.loadSection(SEND_WHEN_READY_SETTINGS);
    if (JSON.stringify(marks) !== JSON.stringify(keptMarks)) {
      this.settingsStore.saveSection(SEND_WHEN_READY_SETTINGS, marks);
    }
    return marks;
  }
}
