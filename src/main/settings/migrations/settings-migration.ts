/** One step of the settings file's layout: from the version before to `toVersion`. */
export interface SettingsMigration {
  toVersion: number;
  /** Takes the sections of the version before to this one (the stored values, still unchecked). */
  migrate: (sections: Record<string, unknown>) => Record<string, unknown>;
}
