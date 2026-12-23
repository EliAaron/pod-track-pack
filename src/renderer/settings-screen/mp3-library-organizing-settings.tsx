import {
  mp3LibraryOrganizingSettingsSection,
  type FolderAndAlbumRule,
  type Mp3LibraryOrganizingSettings,
  type TitleAndFileNameRule,
} from "@shared/mp3-library/mp3-library-settings";
import { SettingNote } from "@/components/setting-note";
import { SettingSelect } from "@/components/setting-select";
import { SettingSwitch } from "@/components/setting-switch";
import type { SettingOption } from "@/settings/setting-options";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";

const FOLDER_AND_ALBUM_OPTIONS: readonly SettingOption<FolderAndAlbumRule>[] = [
  {
    value: "moveToAlbumFolder",
    label: "Move to album folder",
    description: "Folders follow the album tags, which MP3 players group by.",
  },
  {
    value: "tagWithFolderName",
    label: "Set album to folder name",
    description: "Album tags follow the folders. Files outside folders stay as is.",
  },
  { value: "leave", label: "Leave as is" },
];

const TITLE_AND_FILE_NAME_OPTIONS: readonly SettingOption<TitleAndFileNameRule>[] = [
  {
    value: "titleFromFileName",
    label: "Set title to file name",
    description: "The MP3 player shows the file name.",
  },
  {
    value: "fileNameFromTitle",
    label: "Rename file to title",
    description: "Characters not allowed in file names are left out.",
  },
  { value: "leave", label: "Leave as is" },
];

/** The organizing settings, and a way to change some of them. */
interface OrganizingSettingsChanger {
  values: Mp3LibraryOrganizingSettings;
  change: (changes: Partial<Mp3LibraryOrganizingSettings>) => void;
}

function useOrganizingSettings(): OrganizingSettingsChanger {
  const { values, updateValues } = usePersistentSettingsSection(
    mp3LibraryOrganizingSettingsSection,
  );
  return { values, change: (changes) => updateValues((current) => ({ ...current, ...changes })) };
}

/**
 * What the MP3 library screen's Organize button does: how it brings each file's folder and album tag
 * together, and its title tag and file name.
 */
export function Mp3LibraryOrganizingRules() {
  const { values, change } = useOrganizingSettings();
  return (
    <>
      <SettingSelect
        label="If folder and album differ"
        value={values.folderAndAlbumRule}
        options={FOLDER_AND_ALBUM_OPTIONS}
        onChange={(folderAndAlbumRule) => change({ folderAndAlbumRule })}
      />
      <SettingSwitch
        label="Set missing album to folder name"
        isOn={values.isUntaggedFileTaggedWithFolderName}
        onChange={(isUntaggedFileTaggedWithFolderName) =>
          change({ isUntaggedFileTaggedWithFolderName })
        }
      />
      <SettingSelect
        label="If title and file name differ"
        value={values.titleAndFileNameRule}
        options={TITLE_AND_FILE_NAME_OPTIONS}
        onChange={(titleAndFileNameRule) => change({ titleAndFileNameRule })}
      />
      <SettingSwitch
        label="Set missing title to file name"
        isOn={values.isUntitledFileGivenFileName}
        onChange={(isUntitledFileGivenFileName) => change({ isUntitledFileGivenFileName })}
      />
      <SettingNote>
        Tags change in MP3 files only. A file without room for its new tags is rewritten, which
        takes about as long as sending it.
      </SettingNote>
    </>
  );
}
