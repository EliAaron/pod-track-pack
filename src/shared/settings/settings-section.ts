import type { z } from "zod";

/**
 * One feature's part of the settings file: a unique name, the default values, and how stored values are
 * read. Each feature defines its own section in its own module, described once by a schema.
 */
export interface SettingsSection<TValues extends object> {
  readonly name: string;
  /** The values while nothing is stored. */
  readonly defaults: TValues;
  /**
   * Returns complete, valid values from stored ones (from the settings file, or saved by another window):
   * anything missing or not valid (e.g. from an older version) gets its default.
   */
  readonly readValues: (storedValues: unknown) => TValues;
}

/**
 * Creates a settings section from the schema of its values (see `setting-schemas.ts`), whose every field
 * gives its default when missing or not valid; the defaults are what the schema reads from nothing.
 */
export function defineSettingsSection<TSchema extends z.ZodType<object>>(
  name: string,
  schema: TSchema,
): SettingsSection<z.output<TSchema>> {
  const defaults = schema.parse(undefined);
  return {
    name,
    defaults,
    readValues: (storedValues) => {
      const result = schema.safeParse(storedValues);
      return result.success ? result.data : defaults;
    },
  };
}
