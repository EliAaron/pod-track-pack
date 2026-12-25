import { z } from "zod";
import type { RememberedDriveSpace } from "@shared/mp3-library/mp3-library";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";
import type { DriveSpace } from "./drive-space";

/** How old what is kept may get while the MP3 library stays connected. */
const KEPT_FOR_MILLISECONDS = 5 * 60 * 1000;

/** The change of the free space that is kept at once. */
const NOTABLE_CHANGE_BYTES = 10 * 1024 * 1024;

/** The room as it is kept. Only the main process reads and writes this section. */
const REMEMBERED_SPACE_SETTINGS = defineSettingsSection(
  "mp3LibrarySpace",
  completeObject({
    /** The id in the marker file of the folder it was read at; empty while none was read. */
    markerId: z.string().catch(""),
    freeBytes: z.number().nonnegative().catch(0),
    totalBytes: z.number().nonnegative().catch(0),
    readAtMilliseconds: z.number().nonnegative().catch(0),
  }),
);

/**
 * Remembers how much room the MP3 library had when it was last connected, also between the app's runs.
 * While it is connected not every reading is written to the settings file, only notable changes and one
 * every few minutes; `keepLatest` writes the last one when it is disconnected.
 */
export class RememberedDriveSpaceRecord {
  private latest: { markerId: string; space: RememberedDriveSpace } | null = null;

  constructor(private readonly settingsStore: SettingsStore) {}

  /** Notes the room as just read, of the folder with the given marker. */
  note(markerId: string, { freeBytes, totalBytes }: DriveSpace): void {
    const space = { freeBytes, totalBytes, readAtMilliseconds: Date.now() };
    this.latest = { markerId, space };
    const kept = this.read(markerId);
    if (
      kept === null ||
      Math.abs(kept.freeBytes - freeBytes) >= NOTABLE_CHANGE_BYTES ||
      space.readAtMilliseconds - kept.readAtMilliseconds >= KEPT_FOR_MILLISECONDS
    ) {
      this.keepLatest();
    }
  }

  /** Writes the last reading to the settings file, unless it is there already. */
  keepLatest(): void {
    if (this.latest !== null) {
      const { markerId, space } = this.latest;
      this.settingsStore.saveSection(REMEMBERED_SPACE_SETTINGS, { markerId, ...space });
      this.latest = null;
    }
  }

  /** Returns the kept room of the folder with the given marker; null when none was read of it yet. */
  read(markerId: string): RememberedDriveSpace | null {
    const { markerId: keptMarkerId, ...space } =
      this.settingsStore.loadSection(REMEMBERED_SPACE_SETTINGS);
    return keptMarkerId === markerId && space.totalBytes > 0 ? space : null;
  }
}
