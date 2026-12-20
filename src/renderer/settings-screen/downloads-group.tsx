import {
  CONCURRENT_DOWNLOADS_RANGE,
  downloadSettingsSection,
  SOUND_QUALITIES,
  type DownloadSettings,
  type SoundQualityId,
} from "@shared/downloads/download-settings";
import { SettingNote } from "@/components/setting-note";
import { SettingSelect } from "@/components/setting-select";
import { SettingSwitch } from "@/components/setting-switch";
import { useDefaultFolders } from "@/folders/app-folders";
import type { SettingOption } from "@/settings/setting-options";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { FolderSetting } from "./folder-setting";
import { SettingsGroup } from "./settings-group";

const SOUND_QUALITY_OPTIONS: readonly SettingOption<SoundQualityId>[] = SOUND_QUALITIES.map(
  ({ id, label, description }) => ({ value: id, label, description }),
);

const CONCURRENT_DOWNLOAD_OPTIONS: readonly SettingOption<number>[] = Array.from(
  { length: CONCURRENT_DOWNLOADS_RANGE.maximum - CONCURRENT_DOWNLOADS_RANGE.minimum + 1 },
  (_, index) => {
    const count = CONCURRENT_DOWNLOADS_RANGE.minimum + index;
    return { value: count, label: String(count) };
  },
);

/**
 * The Settings screen's card for downloading: the folders that finished files and videos go to, the
 * quality of converted sound, how many downloads run at a time, and even loudness.
 */
export function DownloadsGroup() {
  const { values, updateValues } = usePersistentSettingsSection(downloadSettingsSection);
  const defaultFolders = useDefaultFolders();
  const change = (changes: Partial<DownloadSettings>) =>
    updateValues((current) => ({ ...current, ...changes }));

  return (
    <SettingsGroup title="Downloads">
      <FolderSetting
        label="Finished files wait for the player in"
        chosenFolderPath={values.waitingFolderPath}
        defaultFolderPath={defaultFolders?.waitingFolderPath}
        onChange={(waitingFolderPath) => change({ waitingFolderPath })}
      />
      <FolderSetting
        label="Videos are saved in"
        chosenFolderPath={values.videosFolderPath}
        defaultFolderPath={defaultFolders?.videosFolderPath}
        onChange={(videosFolderPath) => change({ videosFolderPath })}
      />
      <SettingSelect
        label="Quality of converted sound"
        value={values.soundQualityId}
        options={SOUND_QUALITY_OPTIONS}
        onChange={(soundQualityId) => change({ soundQualityId })}
      />
      <SettingNote>
        For YouTube and other sound that is not MP3 already. A podcast&apos;s own MP3 is kept as it
        is.
      </SettingNote>
      <SettingSelect
        label="Downloads at a time"
        value={values.concurrentDownloadCount}
        options={CONCURRENT_DOWNLOAD_OPTIONS}
        onChange={(concurrentDownloadCount) => change({ concurrentDownloadCount })}
      />
      <SettingSwitch
        label="Even loudness"
        isOn={values.isLoudnessEvened}
        onChange={(isLoudnessEvened) => change({ isLoudnessEvened })}
      />
      <SettingNote>
        Brings every episode to the same loudness. Every file is then converted again, so downloads
        take longer.
      </SettingNote>
    </SettingsGroup>
  );
}
