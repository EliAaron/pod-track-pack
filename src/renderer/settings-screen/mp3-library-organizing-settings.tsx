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
    label: "Move the file into its album's folder",
    description: "The folders then follow the album tags, which MP3 players group files by.",
  },
  {
    value: "tagWithFolderName",
    label: "Tag the file with its folder's name",
    description: "The album tags then follow the folders. A file outside any folder stays.",
  },
  { value: "leave", label: "Leave it as it is" },
];

const TITLE_AND_FILE_NAME_OPTIONS: readonly SettingOption<TitleAndFileNameRule>[] = [
  {
    value: "titleFromFileName",
    label: "Give the title the file's name",
    description: "An MP3 player then shows what the file is called.",
  },
  {
    value: "fileNameFromTitle",
    label: "Rename the file to its title",
    description: "Characters a file name can't have are left out of the name.",
  },
  { value: "leave", label: "Leave it as it is" },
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
        label="When a file's folder and album differ"
        value={values.folderAndAlbumRule}
        options={FOLDER_AND_ALBUM_OPTIONS}
        onChange={(folderAndAlbumRule) => change({ folderAndAlbumRule })}
      />
      <SettingSwitch
        label="Tag a file without an album with its folder's name"
        isOn={values.isUntaggedFileTaggedWithFolderName}
        onChange={(isUntaggedFileTaggedWithFolderName) =>
          change({ isUntaggedFileTaggedWithFolderName })
        }
      />
      <SettingSelect
        label="When a file's title and name differ"
        value={values.titleAndFileNameRule}
        options={TITLE_AND_FILE_NAME_OPTIONS}
        onChange={(titleAndFileNameRule) => change({ titleAndFileNameRule })}
      />
      <SettingSwitch
        label="Give a file without a title its name as title"
        isOn={values.isUntitledFileGivenFileName}
        onChange={(isUntitledFileGivenFileName) => change({ isUntitledFileGivenFileName })}
      />
      <SettingNote>
        Tags are changed in MP3 files only. Changing a file&apos;s tags writes the whole file in the
        MP3 library again, which takes about as long as sending it.
      </SettingNote>
    </>
  );
}
