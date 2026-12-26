import { z } from "zod";
import { completeObject, listOfValid } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";
import { NEW_WAITING_FILE_RECORD, type WaitingFileRecord } from "./waiting-file-record";
import type { WaitingFile } from "./waiting-files";

const LIBRARY_IDS_SCHEMA = listOfValid(z.string().min(1));

/** A file's record as it is kept, with what tells which file it is of. */
const KEPT_RECORD_SCHEMA = z.object({
  /** The file's path below the waiting folder, e.g. "Health\2026-12-19 Sleep.mp3". */
  relativePath: z.string().min(1),
  /** The file's size and time; null until the file was listed. */
  sizeBytes: z.number().nullable().catch(null),
  modifiedAtMilliseconds: z.number().nullable().catch(null),
  channelId: z.string().nullable().catch(null),
  chosenLibraryIds: LIBRARY_IDS_SCHEMA.nullable().catch(null),
  sentToLibraryIds: LIBRARY_IDS_SCHEMA.catch([]),
  declinedByLibraryIds: LIBRARY_IDS_SCHEMA.catch([]),
  isDone: z.boolean().catch(false),
});

type KeptRecord = z.output<typeof KEPT_RECORD_SCHEMA>;

/** The records as they are kept. Only the main process reads and writes this section. */
const WAITING_FILES_SETTINGS = defineSettingsSection(
  "filesToSend",
  completeObject({ files: listOfValid(KEPT_RECORD_SCHEMA).catch([]) }),
);

/**
 * Keeps the records of the files in the waiting folder between the app's runs (see `WaitingFileRecord`).
 * A record is of one file: a file downloaded again under the same name (another size or time) starts
 * anew.
 */
export class WaitingFileRecords {
  private recordsByPathKey: ReadonlyMap<string, KeptRecord>;

  constructor(private readonly settingsStore: SettingsStore) {
    const { files } = settingsStore.loadSection(WAITING_FILES_SETTINGS);
    this.recordsByPathKey = new Map(files.map((record) => [toPathKey(record), record]));
  }

  /** Returns every record. A changed record is another object than before. */
  getAll(): readonly KeptRecord[] {
    return [...this.recordsByPathKey.values()];
  }

  /** Returns a file's record. Of an earlier file of its name, only where that one came from holds. */
  read(file: WaitingFile): WaitingFileRecord {
    const kept = this.recordsByPathKey.get(toPathKey(file));
    if (kept === undefined) {
      return NEW_WAITING_FILE_RECORD;
    }
    const isOfThisFile =
      kept.sizeBytes === null ||
      (kept.sizeBytes === file.sizeBytes &&
        kept.modifiedAtMilliseconds === file.modifiedAtMilliseconds);
    const { channelId, chosenLibraryIds } = kept;
    return isOfThisFile ? kept : { ...NEW_WAITING_FILE_RECORD, channelId, chosenLibraryIds };
  }

  /** Starts the record of a download's finished file, which replaced any earlier file of its name. */
  start(
    relativePath: string,
    { channelId, chosenLibraryIds }: Pick<WaitingFileRecord, "channelId" | "chosenLibraryIds">,
  ): void {
    this.keep({
      ...NEW_WAITING_FILE_RECORD,
      channelId,
      chosenLibraryIds,
      relativePath,
      sizeBytes: null,
      modifiedAtMilliseconds: null,
    });
  }

  /** Changes parts of a file's record. */
  change(file: WaitingFile, changes: Partial<WaitingFileRecord>): void {
    this.keep({
      ...this.read(file),
      ...changes,
      relativePath: file.relativePath,
      sizeBytes: file.sizeBytes,
      modifiedAtMilliseconds: file.modifiedAtMilliseconds,
    });
  }

  /**
   * Forgets the files that are gone, after a reading of the waiting folder.
   *
   * @param recordsBefore The records as they were when the reading began: one that was started or changed
   *   since is kept, as the reading may not have its file yet.
   */
  forgetGone(recordsBefore: readonly KeptRecord[], listedFiles: readonly WaitingFile[]): void {
    const listedKeys = new Set(listedFiles.map(toPathKey));
    const goneRecords = new Set(
      recordsBefore.filter((record) => !listedKeys.has(toPathKey(record))),
    );
    const recordsLeft = this.getAll().filter((record) => !goneRecords.has(record));
    // Nothing listed may mean the waiting folder is out of reach for a moment: nothing is forgotten then
    if (listedFiles.length > 0 && recordsLeft.length < this.recordsByPathKey.size) {
      this.save(new Map(recordsLeft.map((record) => [toPathKey(record), record])));
    }
  }

  private keep(record: KeptRecord): void {
    this.save(new Map([...this.recordsByPathKey, [toPathKey(record), record]]));
  }

  private save(recordsByPathKey: ReadonlyMap<string, KeptRecord>): void {
    this.recordsByPathKey = recordsByPathKey;
    this.settingsStore.saveSection(WAITING_FILES_SETTINGS, { files: [...this.getAll()] });
  }
}

/** One text that is the same for the same path, which Windows takes in any letter case. */
function toPathKey({ relativePath }: Pick<KeptRecord, "relativePath">): string {
  return relativePath.normalize("NFC").toLowerCase();
}
