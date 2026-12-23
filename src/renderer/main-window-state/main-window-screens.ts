import { defineSettingsSection } from "@shared/settings/settings-section";
import { completeObject, oneOfSetting } from "@shared/settings/setting-schemas";
import { getSharedSettingsSection } from "@/settings/shared-settings-section";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";

/** The screens of the main window in navigation order, with the names on their tabs. */
export const MAIN_WINDOW_SCREENS = [
  { screen: "whatsNew", label: "What's new" },
  { screen: "channels", label: "Channels" },
  { screen: "singleLink", label: "Single link" },
  { screen: "downloads", label: "Downloads" },
  { screen: "mp3Library", label: "MP3 library" },
  { screen: "savedFiles", label: "Saved files" },
  { screen: "settings", label: "Settings" },
] as const;

/** A screen of the main window. */
export type MainWindowScreen = (typeof MAIN_WINDOW_SCREENS)[number]["screen"];

/** The main window's shown screen, remembered between runs. */
const MAIN_WINDOW_SCREEN_SETTINGS = defineSettingsSection(
  "mainWindowScreen",
  completeObject({
    activeScreen: oneOfSetting<MainWindowScreen>(
      MAIN_WINDOW_SCREENS.map(({ screen }) => screen),
      "whatsNew",
    ),
  }),
);

/** Returns the main window's shown screen; the component redraws when another is shown. */
export function useActiveMainWindowScreen(): MainWindowScreen {
  return usePersistentSettingsSection(MAIN_WINDOW_SCREEN_SETTINGS).values.activeScreen;
}

/** Shows one of the main window's screens (from anywhere, e.g. a link to the Downloads screen). */
export function showMainWindowScreen(screen: MainWindowScreen): void {
  getSharedSettingsSection(MAIN_WINDOW_SCREEN_SETTINGS).updateValues(() => ({
    activeScreen: screen,
  }));
}
