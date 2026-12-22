import { useRef, type ComponentType } from "react";
import { useElementSizeFromFirstPicture } from "@/hooks/use-element-size";
import { AboutSettingsPage } from "./about-settings-page";
import { BackupSettingsPage } from "./backup-settings-page";
import { CheckingSettingsPage } from "./checking-settings-page";
import { DownloadsSettingsPage } from "./downloads-settings-page";
import { HelperProgramsSettingsPage } from "./helper-programs-settings-page";
import { Mp3LibrarySettingsPage } from "./mp3-library-settings-page";
import { useShownSettingsCategory, type SettingsCategory } from "./settings-categories";
import { SettingsCategoryList } from "./settings-category-list";

/** Each category's page. */
const CATEGORY_PAGES: Record<SettingsCategory, ComponentType> = {
  downloads: DownloadsSettingsPage,
  mp3Library: Mp3LibrarySettingsPage,
  checking: CheckingSettingsPage,
  helperPrograms: HelperProgramsSettingsPage,
  backup: BackupSettingsPage,
  about: AboutSettingsPage,
};

/**
 * The narrowest screen (in pixels) with room for the categories' names beside a page of two columns; a
 * narrower one shows their icons alone.
 */
const NARROWEST_SCREEN_WITH_CATEGORY_NAMES_PIXELS = 950;

/**
 * The Settings screen: the categories down its left side, like tabs (Downloads, MP3 library, Checking, Helper
 * programs, Backup, About), and the chosen one's page beside them, which fades in as it is chosen. The
 * chosen category is remembered between runs. In a narrow window the categories show their icons alone.
 */
export function SettingsScreen() {
  const { category, showCategory } = useShownSettingsCategory();
  const screenRef = useRef<HTMLDivElement>(null);
  const { width: screenWidthPixels } = useElementSizeFromFirstPicture(screenRef);
  const showsNames = screenWidthPixels >= NARROWEST_SCREEN_WITH_CATEGORY_NAMES_PIXELS;
  // React needs a capitalized name to draw a component held in a variable
  const Page = CATEGORY_PAGES[category];

  return (
    <div ref={screenRef} className="flex h-full min-h-0 gap-6 p-6">
      <SettingsCategoryList category={category} showsNames={showsNames} onChange={showCategory} />
      {/* A new key per category makes its page fade in afresh when switching */}
      <div
        key={category}
        className="flex min-h-0 min-w-0 flex-1 transition-opacity duration-standard starting:opacity-0"
      >
        <Page />
      </div>
    </div>
  );
}
