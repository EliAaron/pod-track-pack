import type { Unsubscribe } from "@shared/ipc/subscription";

/** IPC channel names for the settings feature. */
export const SETTINGS_CHANNELS = {
  loadSection: "settings:load-section",
  loadAllSections: "settings:load-all-sections",
  saveSection: "settings:save-section",
  sectionChanged: "settings:section-changed",
} as const;

/** A settings section saved by one window, announced to the other windows. */
export interface SettingsSectionChange {
  sectionName: string;
  values: unknown;
}

/**
 * Raw access to stored settings sections, available to the renderer.
 * Values are untyped here; the renderer's platform layer adds types and defaults.
 */
export interface SettingsApi {
  /** Returns the stored values of a section, or undefined if the section was never saved. */
  loadSection(sectionName: string): Promise<unknown>;

  /** Returns every stored section's values by section name (sections never saved are left out). */
  loadAllSections(): Promise<Record<string, unknown>>;

  /** Stores the values of a section, replacing any previous values. Other windows are told about the change. */
  saveSection(sectionName: string, values: unknown): Promise<void>;

  /** Calls the listener whenever another window saves a settings section. */
  subscribeToSectionChanges(listener: (change: SettingsSectionChange) => void): Unsubscribe;
}
