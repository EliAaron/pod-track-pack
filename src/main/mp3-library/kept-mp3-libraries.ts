import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { RememberedDriveSpace } from "@shared/mp3-library/mp3-library";
import {
  createSendWhenReadyMarks,
  type SendWhenReadyMarks,
} from "@shared/mp3-library/send-when-ready";
import { completeObject, listOfValid } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";

/** An MP3 library's folder as the user chose it: found again on any drive by its path and its marker. */
export interface ChosenMp3LibraryFolder {
  /** The id in the folder's marker file. */
  markerId: string;
  /** The folder's path below its drive, e.g. "Podcasts"; empty for the drive itself. */
  pathBelowDrive: string;
}

/** An MP3 library as it is kept between the app's runs. */
interface KeptMp3Library {
  id: string;
  /** The name the user gave it. */
  name: string;
  /** Null while none was chosen. */
  folder: ChosenMp3LibraryFolder | null;
  /** Which of the files to send go to it by themselves. */
  sendWhenReady: SendWhenReadyMarks;
  /** How much room its folder's drive had when it was last connected; null when that was never read. */
  rememberedSpace: RememberedDriveSpace | null;
}

/**
 * The library that is there without anyone having added it. Its id is the same on every computer, so the
 * channels of a backup find it.
 */
const FIRST_LIBRARY = { id: "first", name: "MP3 library" } as const;

const KEY_SCHEMA = z.string().min(1);

const KEPT_LIBRARY_SCHEMA: z.ZodType<KeptMp3Library, unknown> = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).catch(FIRST_LIBRARY.name),
  folder: z
    .object({ markerId: z.string().min(1), pathBelowDrive: z.string() })
    .nullable()
    .catch(null),
  sendWhenReady: completeObject({
    isMarkedByDefault: z.boolean().catch(false),
    exceptions: completeObject({
      relativePaths: listOfValid(KEY_SCHEMA).catch([]),
      downloadIds: listOfValid(KEY_SCHEMA).catch([]),
    }),
  }),
  rememberedSpace: z
    .object({
      freeBytes: z.number().nonnegative(),
      totalBytes: z.number().positive(),
      readAtMilliseconds: z.number().nonnegative(),
    })
    .nullable()
    .catch(null),
});

/** The libraries as they are kept. Only the main process reads and writes this section. */
const MP3_LIBRARIES_SETTINGS = defineSettingsSection(
  "mp3Libraries",
  completeObject({ libraries: listOfValid(KEPT_LIBRARY_SCHEMA).catch([]) }),
);

/** What is kept of one MP3 library, for the library itself to read and change. */
export class KeptMp3LibraryRecord {
  constructor(
    private library: KeptMp3Library,
    private readonly onChanged: () => void,
  ) {}

  read(): KeptMp3Library {
    return this.library;
  }

  change(changes: Partial<Omit<KeptMp3Library, "id">>): void {
    this.library = { ...this.library, ...changes };
    this.onChanged();
  }
}

/** The list of the MP3 libraries, in the order they were added. There is always at least one. */
export class KeptMp3Libraries {
  private records: readonly KeptMp3LibraryRecord[];

  constructor(private readonly settingsStore: SettingsStore) {
    const { libraries } = settingsStore.loadSection(MP3_LIBRARIES_SETTINGS);
    const firstLibrary = createKeptLibrary(FIRST_LIBRARY);
    this.records = (libraries.length > 0 ? libraries : [firstLibrary]).map((library) =>
      this.createRecord(library),
    );
  }

  getRecords(): readonly KeptMp3LibraryRecord[] {
    return this.records;
  }

  /** Adds a library, without a folder yet, at the end of the list. */
  add(name: string): KeptMp3LibraryRecord {
    const record = this.createRecord(createKeptLibrary({ id: randomUUID(), name }));
    this.records = [...this.records, record];
    this.save();
    return record;
  }

  remove(libraryId: string): void {
    this.records = this.records.filter((record) => record.read().id !== libraryId);
    this.save();
  }

  private createRecord(library: KeptMp3Library): KeptMp3LibraryRecord {
    return new KeptMp3LibraryRecord(library, () => this.save());
  }

  private save(): void {
    this.settingsStore.saveSection(MP3_LIBRARIES_SETTINGS, {
      libraries: this.records.map((record) => record.read()),
    });
  }
}

/** Returns a library without a folder, to which nothing is sent by itself. */
function createKeptLibrary({ id, name }: Pick<KeptMp3Library, "id" | "name">): KeptMp3Library {
  return {
    id,
    name,
    folder: null,
    sendWhenReady: createSendWhenReadyMarks(false),
    rememberedSpace: null,
  };
}
