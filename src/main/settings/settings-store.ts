import { isPlainObject } from "@shared/json/plain-object";
import type { SettingsSection } from "@shared/settings/settings-section";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { JsonFileSaver } from "../storage/json-file-saver";
import {
  loadVersionedJsonFile,
  type VersionedJsonFileFormat,
} from "../storage/versioned-json-file";
import { migrateSettingsSections, SETTINGS_SCHEMA_VERSION } from "./migrations/settings-migrations";

/** Name of the settings file inside the app data folder. */
export const SETTINGS_FILE_NAME = "settings.json";

/** Layout of the settings file: a schema version and one entry per feature section. */
interface SettingsFileContent {
  schemaVersion: number;
  sections: Record<string, unknown>;
}

/**
 * Keeps all settings sections in memory and saves them to one JSON file on every change.
 * Each feature reads and writes only its own section; a feature of the main process can follow a section
 * that the pages change (`onSectionSaved`).
 */
export class SettingsStore {
  private readonly fileSaver: JsonFileSaver;
  private readonly content: SettingsFileContent;
  /** The listeners of each section's saves, by section name. */
  private readonly saveListenersBySection = new Map<string, Set<() => void>>();

  constructor(filePath: string) {
    this.fileSaver = new JsonFileSaver(filePath, "Settings");
    this.content = loadVersionedJsonFile(filePath, SETTINGS_FILE_FORMAT);
  }

  /** Returns a section's values, with defaults for anything not stored yet or not valid. */
  loadSection<TValues extends object>(section: SettingsSection<TValues>): TValues {
    return section.readValues(this.loadStoredValues(section.name));
  }

  /** Stores a section's values and saves the settings file. */
  saveSection<TValues extends object>(section: SettingsSection<TValues>, values: TValues): void {
    this.saveStoredValues(section.name, values);
  }

  /** Returns a section's stored values as they are in the file, or undefined if never saved. */
  loadStoredValues(sectionName: string): unknown {
    return this.content.sections[sectionName];
  }

  /** Returns every stored section's values as they are in the file, by section name. */
  loadAllStoredValues(): Record<string, unknown> {
    return { ...this.content.sections };
  }

  /** Stores a section's values as given, saves the settings file, and tells the section's listeners. */
  saveStoredValues(sectionName: string, values: unknown): void {
    this.content.sections[sectionName] = values;
    this.fileSaver.save(this.content);
    for (const listener of this.saveListenersBySection.get(sectionName) ?? []) {
      listener();
    }
  }

  /**
   * Calls the listener after every save of a section, by any window or the main process (it reads the
   * new values with `loadSection`). Returns a function that stops the calls.
   */
  onSectionSaved(sectionName: string, listener: () => void): Unsubscribe {
    const listeners = this.saveListenersBySection.get(sectionName) ?? new Set<() => void>();
    listeners.add(listener);
    this.saveListenersBySection.set(sectionName, listeners);
    return () => {
      listeners.delete(listener);
    };
  }
}

/** How the settings file is read: validated, then upgraded to the current schema. */
const SETTINGS_FILE_FORMAT: VersionedJsonFileFormat<SettingsFileContent> = {
  name: "Settings",
  createEmpty: createEmptySettings,
  toCurrentSchema: (fileContent) =>
    migrateToCurrentSchema(validateSettingsFileContent(fileContent)),
};

/** Checks that parsed JSON has the settings file layout; throws if it does not. */
function validateSettingsFileContent(fileContent: unknown): SettingsFileContent {
  const hasSettingsLayout =
    isPlainObject(fileContent) &&
    typeof fileContent.schemaVersion === "number" &&
    isPlainObject(fileContent.sections);
  if (!hasSettingsLayout) {
    throw new Error("Settings file does not have the expected layout.");
  }
  return fileContent as unknown as SettingsFileContent;
}

/** Upgrades settings saved by an older app version to the current schema. */
function migrateToCurrentSchema(settings: SettingsFileContent): SettingsFileContent {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    sections: migrateSettingsSections(settings.sections, settings.schemaVersion),
  };
}

function createEmptySettings(): SettingsFileContent {
  return { schemaVersion: SETTINGS_SCHEMA_VERSION, sections: {} };
}
