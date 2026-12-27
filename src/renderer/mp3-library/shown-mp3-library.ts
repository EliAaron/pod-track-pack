import { z } from "zod";
import { completeObject } from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";
import {
  showMainWindowScreen,
  useActiveMainWindowScreen,
} from "@/main-window-state/main-window-screens";
import { getSharedSettingsSection } from "@/settings/shared-settings-section";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { useMp3LibraryIds } from "./mp3-library-status";

/** Which tab the MP3 library screen shows where there are several libraries, remembered between runs. */
const MP3_LIBRARY_SCREEN_SETTINGS = defineSettingsSection(
  "mp3LibraryScreen",
  completeObject({
    /** The id of the library whose tab shows, or showed last; empty until one was chosen. */
    shownLibraryId: z.string().catch(""),
    /** True while the Sync tab shows instead. */
    isSyncShown: z.boolean().catch(false),
  }),
);

/**
 * Returns the id of the MP3 library whose page the MP3 library screen shows: the last chosen one, or the
 * first where that one isn't there; undefined while the Sync page shows, and until the libraries have
 * arrived.
 */
export function useShownMp3LibraryId(): string | undefined {
  const { shownLibraryId } = usePersistentSettingsSection(MP3_LIBRARY_SCREEN_SETTINGS).values;
  const libraryIds = useMp3LibraryIds();
  const isSyncShown = useIsMp3LibrarySyncShown();
  return isSyncShown
    ? undefined
    : (libraryIds.find((libraryId) => libraryId === shownLibraryId) ?? libraryIds[0]);
}

/** Returns true while the MP3 library screen shows the Sync page: it was chosen, and there are several libraries. */
export function useIsMp3LibrarySyncShown(): boolean {
  const { isSyncShown } = usePersistentSettingsSection(MP3_LIBRARY_SCREEN_SETTINGS).values;
  return useMp3LibraryIds().length > 1 && isSyncShown;
}

/** Returns true while an MP3 library's page is in sight: the MP3 library screen shows it, and is itself shown. */
export function useIsMp3LibraryPageInSight(libraryId: string): boolean {
  const activeScreen = useActiveMainWindowScreen();
  return useShownMp3LibraryId() === libraryId && activeScreen === "mp3Library";
}

/** Returns true while the Sync page is in sight: the MP3 library screen shows it, and is itself shown. */
export function useIsMp3LibrarySyncInSight(): boolean {
  const activeScreen = useActiveMainWindowScreen();
  return useIsMp3LibrarySyncShown() && activeScreen === "mp3Library";
}

/** Has the MP3 library screen show a library's page. */
export function showMp3LibraryTab(libraryId: string): void {
  getSharedSettingsSection(MP3_LIBRARY_SCREEN_SETTINGS).updateValues(() => ({
    shownLibraryId: libraryId,
    isSyncShown: false,
  }));
}

/** Has the MP3 library screen show the Sync page. */
export function showMp3LibrarySyncTab(): void {
  getSharedSettingsSection(MP3_LIBRARY_SCREEN_SETTINGS).updateValues((values) => ({
    ...values,
    isSyncShown: true,
  }));
}

/** Shows an MP3 library's page, from anywhere: the MP3 library screen comes to the front with it. */
export function showMp3LibraryPage(libraryId: string): void {
  showMp3LibraryTab(libraryId);
  showMainWindowScreen("mp3Library");
}

/** Shows the Sync page, from anywhere: the MP3 library screen comes to the front with it. */
export function showMp3LibrarySyncPage(): void {
  showMp3LibrarySyncTab();
  showMainWindowScreen("mp3Library");
}
