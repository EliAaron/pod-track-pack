import { existsSync } from "node:fs";
import { z } from "zod";
import { SAVED_FILE_FORMS, type SavedFile } from "@shared/saved-files/saved-files-ipc";
import { JsonListFile } from "../storage/json-list-file";

const savedFileSchema: z.ZodType<SavedFile, unknown> = z.object({
  id: z.string().min(1),
  title: z.string(),
  pageUrl: z.string().nullable().catch(null),
  form: z.enum(SAVED_FILE_FORMS),
  formatLabel: z.string().catch(""),
  filePath: z.string().min(1),
  sizeBytes: z.number().nonnegative().catch(0),
  savedAt: z.string(),
});

/** The list of the files the app saved, kept between its runs. */
export class SavedFileStore {
  private readonly listFile: JsonListFile<SavedFile>;
  private files: SavedFile[];
  /** True when no list was kept yet: this version of the app runs for the first time. */
  readonly isNew: boolean;

  constructor(filePath: string) {
    this.isNew = !existsSync(filePath);
    this.listFile = new JsonListFile(filePath, "Saved files", savedFileSchema);
    this.files = this.listFile.load();
  }

  /** Returns the files, in the order they were saved. */
  getFiles(): readonly SavedFile[] {
    return this.files;
  }

  /** Replaces the list. */
  saveFiles(files: readonly SavedFile[]): void {
    this.files = [...files];
    this.listFile.save(this.files);
  }
}
