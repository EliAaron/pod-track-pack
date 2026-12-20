import type { SettingsSection } from "@shared/settings/settings-section";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Every stored section's values (by section name), once preloaded; null until then. */
let preloadedStoredValues: Map<string, unknown> | null = null;

/**
 * Loads every stored settings section at once, so the window's first drawing can already show the saved
 * settings instead of defaults. Sections saved later by other windows are kept up to date here too.
 */
export async function preloadSettingsSections(): Promise<void> {
  const settingsApi = getPreloadApi().settings;
  const storedValues = new Map(Object.entries(await settingsApi.loadAllSections()));
  settingsApi.subscribeToSectionChanges((change) =>
    storedValues.set(change.sectionName, change.values),
  );
  preloadedStoredValues = storedValues;
}

/**
 * Returns a section's preloaded values (with defaults for anything not stored or not valid), or undefined if the
 * settings weren't preloaded in this window.
 */
export function readPreloadedSettingsSection<TValues extends object>(
  section: SettingsSection<TValues>,
): TValues | undefined {
  return preloadedStoredValues
    ? section.readValues(preloadedStoredValues.get(section.name))
    : undefined;
}

/** Loads a settings section, with defaults for anything not stored yet. */
export async function loadSettingsSection<TValues extends object>(
  section: SettingsSection<TValues>,
): Promise<TValues> {
  const storedValues = await getPreloadApi().settings.loadSection(section.name);
  return section.readValues(storedValues);
}

/** Saves a settings section, replacing its previously stored values. */
export function saveSettingsSection<TValues extends object>(
  section: SettingsSection<TValues>,
  values: TValues,
): Promise<void> {
  return getPreloadApi().settings.saveSection(section.name, values);
}

/** Calls the listener with the new values whenever another window saves this settings section. */
export function subscribeToSettingsSection<TValues extends object>(
  section: SettingsSection<TValues>,
  listener: (values: TValues) => void,
): Unsubscribe {
  return getPreloadApi().settings.subscribeToSectionChanges((change) => {
    if (change.sectionName === section.name) {
      listener(section.readValues(change.values));
    }
  });
}
