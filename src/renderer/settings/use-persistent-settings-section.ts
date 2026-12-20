import { useSyncExternalStore } from "react";
import type { SettingsSection } from "@shared/settings/settings-section";
import { getSharedSettingsSection } from "./shared-settings-section";

/** Values of a settings section, plus a way to change them. */
interface PersistentSettingsSection<TValues extends object> {
  /** Current values: the defaults until the stored values have loaded. */
  values: TValues;
  /** True once the stored values have loaded. */
  hasLoaded: boolean;
  /** Changes the values from the current ones; the new values are saved shortly after. */
  updateValues: (calculateNewValues: (currentValues: TValues) => TValues) => void;
}

/**
 * Returns a settings section's values and a way to change them. Every component in this window that uses
 * the same section sees the same values, changes are saved automatically, and changes saved by other
 * windows arrive live. Pass a section defined once at module level.
 */
export function usePersistentSettingsSection<TValues extends object>(
  section: SettingsSection<TValues>,
): PersistentSettingsSection<TValues> {
  const sharedSection = getSharedSettingsSection(section);

  const snapshot = useSyncExternalStore(sharedSection.subscribe, sharedSection.getSnapshot);

  return {
    values: snapshot.values,
    hasLoaded: snapshot.hasLoaded,
    updateValues: sharedSection.updateValues,
  };
}
