import { Archive, Download, Headphones, Info, RefreshCw, Wrench } from "lucide-react";
import { defineSettingsSection } from "@shared/settings/settings-section";
import { completeObject, oneOfSetting } from "@shared/settings/setting-schemas";
import type { SettingOption } from "@/settings/setting-options";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";

/** The Settings screen's categories in the order its list shows them. */
const SETTINGS_CATEGORIES = [
  "downloads",
  "mp3Library",
  "checking",
  "helperPrograms",
  "backup",
  "about",
] as const;

/** One of the Settings screen's categories, each shown as a page of its own. */
export type SettingsCategory = (typeof SETTINGS_CATEGORIES)[number];

/** The name and icon of each category. */
const CATEGORY_NAMES_AND_ICONS: Record<
  SettingsCategory,
  Omit<SettingOption<SettingsCategory>, "value">
> = {
  downloads: { label: "Downloads", icon: Download },
  mp3Library: { label: "MP3 library", icon: Headphones },
  checking: { label: "Checking", icon: RefreshCw },
  helperPrograms: { label: "Helper programs", icon: Wrench },
  backup: { label: "Backup", icon: Archive },
  about: { label: "About", icon: Info },
};

/** The Settings screen's categories in the order its list shows them, each with its name and icon. */
export const SETTINGS_CATEGORY_OPTIONS: readonly SettingOption<SettingsCategory>[] =
  SETTINGS_CATEGORIES.map((category) => ({
    value: category,
    ...CATEGORY_NAMES_AND_ICONS[category],
  }));

/** The Settings screen's shown category, remembered between runs. */
const SETTINGS_SCREEN_SETTINGS = defineSettingsSection(
  "settingsScreen",
  completeObject({ shownCategory: oneOfSetting(SETTINGS_CATEGORIES, "downloads") }),
);

/** The Settings screen's shown category, and a way to show another. */
interface ShownSettingsCategory {
  category: SettingsCategory;
  showCategory: (category: SettingsCategory) => void;
}

/** Returns the Settings screen's shown category (remembered between runs) and a way to show another. */
export function useShownSettingsCategory(): ShownSettingsCategory {
  const { values, updateValues } = usePersistentSettingsSection(SETTINGS_SCREEN_SETTINGS);
  return {
    category: values.shownCategory,
    showCategory: (category) => updateValues(() => ({ shownCategory: category })),
  };
}
