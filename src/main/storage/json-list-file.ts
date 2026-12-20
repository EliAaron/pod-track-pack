import { z } from "zod";
import { isPlainObject } from "@shared/json/plain-object";
import { listOfValid } from "@shared/settings/setting-schemas";
import { JsonFileSaver } from "./json-file-saver";
import { loadVersionedJsonFile } from "./versioned-json-file";

/** The layout version of the app's list files; a change in an item's fields is absorbed by its schema. */
const LIST_FILE_SCHEMA_VERSION = 1;

/**
 * A JSON file that holds one list (e.g. the channels). Each item is checked against a schema when the
 * file is read, and an item that can't be read is left out instead of failing the whole list. A file that
 * can't be read at all is kept aside and the list starts empty (see `loadVersionedJsonFile`).
 */
export class JsonListFile<TItem> {
  private readonly fileSaver: JsonFileSaver;

  /**
   * @param filePath The file.
   * @param description What the file holds, for the log (e.g. "Channels").
   * @param itemSchema The schema of one item.
   */
  constructor(
    private readonly filePath: string,
    private readonly description: string,
    private readonly itemSchema: z.ZodType<TItem, unknown>,
  ) {
    this.fileSaver = new JsonFileSaver(filePath, description);
  }

  /** Reads the list; empty when there is no file yet. */
  load(): TItem[] {
    return loadVersionedJsonFile<TItem[]>(this.filePath, {
      name: this.description,
      createEmpty: () => [],
      toCurrentSchema: (fileContent) => this.readItems(fileContent),
    });
  }

  /** Writes the list, replacing the file. */
  save(items: readonly TItem[]): void {
    this.fileSaver.save({ schemaVersion: LIST_FILE_SCHEMA_VERSION, items });
  }

  private readItems(fileContent: unknown): TItem[] {
    if (!isPlainObject(fileContent) || !Array.isArray(fileContent.items)) {
      throw new Error(`${this.description} file does not have the expected layout.`);
    }
    return listOfValid(this.itemSchema).parse(fileContent.items);
  }
}
