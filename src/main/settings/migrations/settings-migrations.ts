/** One step of the settings file's layout: from the version before to `toVersion`. */
interface SettingsMigration {
  toVersion: number;
  /** Takes the sections of the version before to this one (the stored values, still unchecked). */
  migrate: (sections: Record<string, unknown>) => Record<string, unknown>;
}

/**
 * Every step of the settings file's layout, in order (version 1 is the first layout, so there is none
 * yet). When the layout changes, add a file with the step beside this one and its entry at the end.
 */
const SETTINGS_MIGRATIONS: readonly SettingsMigration[] = [];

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
