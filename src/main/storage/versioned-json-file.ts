import { moveFileAside, readJsonFile } from "./json-file";

/** How to read one kind of versioned JSON file (e.g. settings, channels). */
export interface VersionedJsonFileFormat<TContent> {
  /** Name used in messages, e.g. "Settings". */
  name: string;
  /** Content to start with when there is no file (or it could not be read). */
  createEmpty: () => TContent;
  /** Checks parsed JSON and upgrades it to the current schema; throws if it cannot be used. */
  toCurrentSchema: (fileContent: unknown) => TContent;
}

/**
 * Reads a JSON file and upgrades it to the current schema. A missing file gives empty content;
 * an unreadable or invalid file is kept aside (renamed, not deleted) and replaced with empty content.
 */
export function loadVersionedJsonFile<TContent>(
  filePath: string,
  format: VersionedJsonFileFormat<TContent>,
): TContent {
  try {
    const fileContent = readJsonFile(filePath);
    return fileContent === undefined ? format.createEmpty() : format.toCurrentSchema(fileContent);
  } catch (error) {
    const movedFilePath = moveFileAside(filePath, `unreadable-${Date.now()}`);
    console.error(
      `${format.name} file could not be read and was moved to ${movedFilePath}.`,
      error,
    );
    return format.createEmpty();
  }
}
