import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { getSharedSettingsSection } from "@/settings/shared-settings-section";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { useMp3LibraryIds } from "./mp3-library-status";

/** Which of several MP3 libraries' tabs the MP3 library screen shows, remembered between runs. */
const MP3_LIBRARY_SCREEN_SETTINGS = defineSettingsSection(
  "mp3LibraryScreen",
  completeObject({
    /** The library's id; empty until one was chosen. */
    shownLibraryId: z.string().catch(""),
  }),
);

/**
 * Returns the id of the MP3 library whose page the MP3 library screen shows: the last chosen one, or the
 * first where that one isn't there; undefined until the libraries have arrived.
 */
export function useShownMp3LibraryId(): string | undefined {
  const { shownLibraryId } = usePersistentSettingsSection(MP3_LIBRARY_SCREEN_SETTINGS).values;
  const libraryIds = useMp3LibraryIds();
  return libraryIds.find((libraryId) => libraryId === shownLibraryId) ?? libraryIds[0];
}

/** Has the MP3 library screen show a library's page. */
export function showMp3LibraryTab(libraryId: string): void {
  getSharedSettingsSection(MP3_LIBRARY_SCREEN_SETTINGS).updateValues(() => ({
    shownLibraryId: libraryId,
  }));
}

/** Shows an MP3 library's page, from anywhere: the MP3 library screen comes to the front with it. */
export function showMp3LibraryPage(libraryId: string): void {
  showMp3LibraryTab(libraryId);
  showMainWindowScreen("mp3Library");
}
