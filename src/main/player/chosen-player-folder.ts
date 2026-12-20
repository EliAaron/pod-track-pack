import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";

/** The player's folder as the user chose it. Only the main process reads and writes this section. */
const CHOSEN_PLAYER_FOLDER_SETTINGS = defineSettingsSection(
  "playerFolder",
  completeObject({
    /** The id in the folder's marker file; empty while no folder was chosen. */
    markerId: z.string().catch(""),
    /** The folder's path below its drive, e.g. "Podcasts"; empty for the drive itself. */
    pathBelowDrive: z.string().catch(""),
  }),
);

/** The player's folder as the user chose it: found again on any drive by its path and its marker. */
export interface ChosenPlayerFolder {
  /** The id in the folder's marker file. */
  markerId: string;
  /** The folder's path below its drive, e.g. "Podcasts"; empty for the drive itself. */
  pathBelowDrive: string;
}

/** Returns the chosen player's folder, or null while none was chosen. */
export function readChosenPlayerFolder(settingsStore: SettingsStore): ChosenPlayerFolder | null {
  const chosenFolder = settingsStore.loadSection(CHOSEN_PLAYER_FOLDER_SETTINGS);
  return chosenFolder.markerId === "" ? null : chosenFolder;
}

/** Keeps the chosen player's folder for the next runs. */
export function saveChosenPlayerFolder(
  settingsStore: SettingsStore,
  chosenFolder: ChosenPlayerFolder,
): void {
  settingsStore.saveSection(CHOSEN_PLAYER_FOLDER_SETTINGS, chosenFolder);
}
