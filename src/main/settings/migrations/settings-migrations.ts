import { MP3_LIBRARY_KINDS_MIGRATION } from "./mp3-library-kinds-migration";
import { MP3_LIBRARY_NAMES_MIGRATION } from "./mp3-library-names-migration";
import type { SettingsMigration } from "./settings-migration";
import { SEVERAL_MP3_LIBRARIES_MIGRATION } from "./several-mp3-libraries-migration";

/**
 * Every step of the settings file's layout, in order (version 1 is the first layout). When the layout
 * changes, add a file with the step beside this one and its entry at the end.
 */
const SETTINGS_MIGRATIONS: readonly SettingsMigration[] = [
  MP3_LIBRARY_NAMES_MIGRATION,
  SEVERAL_MP3_LIBRARIES_MIGRATION,
  MP3_LIBRARY_KINDS_MIGRATION,
];

/** Version of the settings file layout: the one the last step leads to. */
export const SETTINGS_SCHEMA_VERSION = SETTINGS_MIGRATIONS.at(-1)?.toVersion ?? 1;

/** Upgrades sections saved with an older layout version to the current one, step by step. */
export function migrateSettingsSections(
  sections: Record<string, unknown>,
  storedVersion: number,
): Record<string, unknown> {
  return SETTINGS_MIGRATIONS.filter((migration) => migration.toVersion > storedVersion).reduce(
    (migratedSections, migration) => migration.migrate(migratedSections),
    sections,
  );
}
