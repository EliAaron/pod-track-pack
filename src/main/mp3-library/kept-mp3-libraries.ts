import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  NO_AUTOMATIC_COPYING,
  type AutomaticCopying,
  type RememberedDriveSpace,
} from "@shared/mp3-library/mp3-library";
import { MP3_LIBRARY_KIND_IDS, type Mp3LibraryKindId } from "@shared/mp3-library/mp3-library-kinds";
import {
  createSendWhenReadyMarks,
  type SendWhenReadyMarks,
} from "@shared/mp3-library/send-when-ready";
import { completeObject, listOfValid, recordOfValid } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";
import type { LibraryLocator } from "./library-kind";

/** An MP3 library as it is kept between the app's runs. */
interface KeptMp3Library {
  id: string;
  /** The name the user gave it. */
  name: string;
  kindId: Mp3LibraryKindId;
  /** Where it is, in its kind's own terms; empty while no place was chosen for it. */
  locator: LibraryLocator;
  /** Which of the files to send go to it by themselves. */
  sendWhenReady: SendWhenReadyMarks;
  automaticCopying: AutomaticCopying;
  /** How much room it had when it was last connected; null when that was never read. */
  rememberedSpace: RememberedDriveSpace | null;
}

/** What a library is added with. */
type AddedMp3Library = Pick<KeptMp3Library, "name" | "kindId" | "automaticCopying">;

/**
 * The library that is there without anyone having added it. Its id is the same on every computer, so the
 * channels of a backup find it.
 */
const FIRST_LIBRARY = {
  id: "first",
  name: "MP3 library",
  kindId: "folder",
  automaticCopying: NO_AUTOMATIC_COPYING,
} as const;

const KEY_SCHEMA = z.string().min(1);

const KEPT_LIBRARY_SCHEMA: z.ZodType<KeptMp3Library, unknown> = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).catch(FIRST_LIBRARY.name),
  kindId: z.enum(MP3_LIBRARY_KIND_IDS),
  locator: recordOfValid(z.string()).catch({}),
  sendWhenReady: completeObject({
    isMarkedByDefault: z.boolean().catch(false),
    exceptions: completeObject({
      relativePaths: listOfValid(KEY_SCHEMA).catch([]),
      downloadIds: listOfValid(KEY_SCHEMA).catch([]),
    }),
  }),
  automaticCopying: completeObject({
    isOn: z.boolean().catch(false),
    targetLibraryId: z.string().min(1).nullable().catch(null),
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

  /** Adds a library, without a place yet, at the end of the list. */
  add(library: AddedMp3Library): KeptMp3LibraryRecord {
    const record = this.createRecord(createKeptLibrary({ ...library, id: randomUUID() }));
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

/** Returns a library without a place, to which nothing is sent by itself. */
function createKeptLibrary({
  id,
  name,
  kindId,
  automaticCopying,
}: AddedMp3Library & Pick<KeptMp3Library, "id">): KeptMp3Library {
  return {
    id,
    name,
    kindId,
    locator: {},
    sendWhenReady: createSendWhenReadyMarks(false),
    automaticCopying,
    rememberedSpace: null,
  };
}
