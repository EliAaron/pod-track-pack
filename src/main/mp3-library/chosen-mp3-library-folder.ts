import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import type { SettingsStore } from "../settings/settings-store";

/** The MP3 library's folder as the user chose it. Only the main process reads and writes this section. */
const CHOSEN_MP3_LIBRARY_FOLDER_SETTINGS = defineSettingsSection(
  "mp3LibraryFolder",
  completeObject({
    /** The id in the folder's marker file; empty while no folder was chosen. */
    markerId: z.string().catch(""),
    /** The folder's path below its drive, e.g. "Podcasts"; empty for the drive itself. */
    pathBelowDrive: z.string().catch(""),
  }),
);

/** The MP3 library's folder as the user chose it: found again on any drive by its path and its marker. */
export interface ChosenMp3LibraryFolder {
  /** The id in the folder's marker file. */
  markerId: string;
  /** The folder's path below its drive, e.g. "Podcasts"; empty for the drive itself. */
  pathBelowDrive: string;
}

/** Returns the chosen MP3 library's folder, or null while none was chosen. */
export function readChosenMp3LibraryFolder(
  settingsStore: SettingsStore,
): ChosenMp3LibraryFolder | null {
  const chosenFolder = settingsStore.loadSection(CHOSEN_MP3_LIBRARY_FOLDER_SETTINGS);
  return chosenFolder.markerId === "" ? null : chosenFolder;
}

/** Keeps the chosen MP3 library's folder for the next runs. */
export function saveChosenMp3LibraryFolder(
  settingsStore: SettingsStore,
  chosenFolder: ChosenMp3LibraryFolder,
): void {
  settingsStore.saveSection(CHOSEN_MP3_LIBRARY_FOLDER_SETTINGS, chosenFolder);
}
