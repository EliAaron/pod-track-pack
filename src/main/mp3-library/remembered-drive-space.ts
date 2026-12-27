import type { RememberedDriveSpace } from "@shared/mp3-library/mp3-library";
import type { KeptMp3LibraryRecord } from "./kept-mp3-libraries";
import type { StorageSpace } from "./library-kind";

/** How old what is kept may get while the MP3 library stays connected. */
const KEPT_FOR_MILLISECONDS = 5 * 60 * 1000;

/** The change of the free space that is kept at once. */
const NOTABLE_CHANGE_BYTES = 10 * 1024 * 1024;

/**
 * Remembers how much room an MP3 library had when it was last connected, also between the app's runs.
 * While it is connected not every reading is written to the settings file, only notable changes and one
 * every few minutes; `keepLatest` writes the last one when it is disconnected.
 */
export class RememberedDriveSpaceRecord {
  private latestSpace: RememberedDriveSpace | null = null;

  constructor(private readonly keptLibrary: KeptMp3LibraryRecord) {}

  /** Notes the room as just read. */
  note({ freeBytes, totalBytes }: StorageSpace): void {
    this.latestSpace = { freeBytes, totalBytes, readAtMilliseconds: Date.now() };
    const kept = this.read();
    if (
      kept === null ||
      Math.abs(kept.freeBytes - freeBytes) >= NOTABLE_CHANGE_BYTES ||
      this.latestSpace.readAtMilliseconds - kept.readAtMilliseconds >= KEPT_FOR_MILLISECONDS
    ) {
      this.keepLatest();
    }
  }

  /** Writes the last reading to the settings file, unless it is there already. */
  keepLatest(): void {
    if (this.latestSpace !== null) {
      this.keptLibrary.change({ rememberedSpace: this.latestSpace });
      this.latestSpace = null;
    }
  }

  /** Forgets the room: the library got another place. */
  forget(): void {
    this.latestSpace = null;
    this.keptLibrary.change({ rememberedSpace: null });
  }

  /** Returns the kept room; null when none was read yet. */
  read(): RememberedDriveSpace | null {
    return this.keptLibrary.read().rememberedSpace;
  }
}
