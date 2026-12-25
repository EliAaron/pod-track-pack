import {
  CONCURRENT_DOWNLOADS_RANGE,
  downloadSettingsSection,
  HIGHEST_BITRATE_CHOICES,
  NO_BITRATE_LIMIT,
  type HighestBitrate,
  type NameDateStyle,
  SOUND_QUALITIES,
  type DownloadSettings,
  type SoundQualityId,
} from "@shared/downloads/download-settings";
import { keepAwakeSettingsSection } from "@shared/power/keep-awake-settings";
import { SettingNote } from "@/components/setting-note";
import { SettingSelect } from "@/components/setting-select";
import { SettingSwitch } from "@/components/setting-switch";
import { useDefaultFolders } from "@/folders/app-folders";
import type { SettingOption } from "@/settings/setting-options";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { FolderSetting } from "./folder-setting";
import { SettingsGroup, SettingsPage } from "./settings-page";
import { YoutubeSignInGroup } from "./youtube-sign-in-group";

const SOUND_QUALITY_OPTIONS: readonly SettingOption<SoundQualityId>[] = SOUND_QUALITIES.map(
  ({ id, label, description }) => ({ value: id, label, description }),
);

const HIGHEST_BITRATE_OPTIONS: readonly SettingOption<HighestBitrate>[] =
  HIGHEST_BITRATE_CHOICES.map((bitrate) => ({
    value: bitrate,
    label: bitrate === NO_BITRATE_LIMIT ? "No limit" : `${bitrate} kbps`,
    description:
      bitrate === NO_BITRATE_LIMIT
        ? "Original MP3 files are kept as is."
        : `Up to ${Math.round((bitrate * 3600) / 8 / 1000)} MB per hour`,
  }));

const NAME_DATE_STYLE_OPTIONS: readonly SettingOption<NameDateStyle>[] = [
  {
    value: "dayAndMonth",
    label: "Day and month (07.12)",
    description: "Short. Doesn't sort by date across months.",
  },
  {
    value: "fullDate",
    label: "Full date (2026-12-07)",
    description: "Sorts by date.",
  },
  { value: "none", label: "None", description: "Title only." },
];

const CONCURRENT_DOWNLOAD_OPTIONS: readonly SettingOption<number>[] = Array.from(
  { length: CONCURRENT_DOWNLOADS_RANGE.maximum - CONCURRENT_DOWNLOADS_RANGE.minimum + 1 },
  (_, index) => {
    const count = CONCURRENT_DOWNLOADS_RANGE.minimum + index;
    return { value: count, label: String(count) };
  },
);

/** The download settings, and a way to change some of them. */
interface DownloadSettingsChanger {
  values: DownloadSettings;
  change: (changes: Partial<DownloadSettings>) => void;
}

function useDownloadSettings(): DownloadSettingsChanger {
  const { values, updateValues } = usePersistentSettingsSection(downloadSettingsSection);
  return { values, change: (changes) => updateValues((current) => ({ ...current, ...changes })) };
}

/**
 * The Downloads page: the quality files are kept in, even loudness, how files are named, the folders
 * finished files, audio files, videos, and other files go to, how many downloads run at a time, whether the
 * computer is kept awake meanwhile, and whether YouTube downloads may use Firefox's sign-in.
 */
export function DownloadsSettingsPage() {
  const settings = useDownloadSettings();
  return (
    <SettingsPage category="downloads">
      <QualityGroup {...settings} />
      <LoudnessGroup {...settings} />
      <NamesGroup {...settings} />
      <FoldersGroup {...settings} />
      <DownloadingGroup {...settings} />
      <PowerGroup />
      <YoutubeSignInGroup />
    </SettingsPage>
  );
}

/** The highest quality a file is kept in, and the quality sound is converted to. */
function QualityGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Quality">
      <SettingSelect
        label="Max bitrate"
        value={values.highestBitrateKilobitsPerSecond}
        options={HIGHEST_BITRATE_OPTIONS}
        onChange={(highestBitrateKilobitsPerSecond) => change({ highestBitrateKilobitsPerSecond })}
      />
      <SettingNote>
        MP3 files above it are re-encoded (about a minute per hour of audio); others are kept as is.
      </SettingNote>
      <SettingSelect
        label="Conversion bitrate"
        value={values.soundQualityId}
        options={SOUND_QUALITY_OPTIONS}
        onChange={(soundQualityId) => change({ soundQualityId })}
      />
      <SettingNote>For YouTube and other non-MP3 audio. Limited by the max bitrate.</SettingNote>
    </SettingsGroup>
  );
}

/** Whether every file is brought to the same loudness. */
function LoudnessGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Loudness">
      <SettingSwitch
        label="Normalize loudness"
        isOn={values.isLoudnessEvened}
        onChange={(isLoudnessEvened) => change({ isLoudnessEvened })}
      />
      <SettingNote>
        Same loudness for all episodes. Adds about half a minute per hour of audio. MP3 files
        aren&apos;t re-encoded; their volume changes in 1.5 dB steps.
      </SettingNote>
    </SettingsGroup>
  );
}

/** How an episode's file is named: the date its name starts with. */
function NamesGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Names">
      <SettingSelect
        label="Date prefix"
        value={values.nameDateStyle}
        options={NAME_DATE_STYLE_OPTIONS}
        onChange={(nameDateStyle) => change({ nameDateStyle })}
      />
      <SettingNote>
        Added to the file name and the title tag, so the MP3 player shows the same name.
      </SettingNote>
    </SettingsGroup>
  );
}

/** Where finished files wait for the MP3 library, and where the files saved outside it go. */
function FoldersGroup({ values, change }: DownloadSettingsChanger) {
  const defaultFolders = useDefaultFolders();
  return (
    <SettingsGroup title="Folders">
      <FolderSetting
        label="Files to send"
        chosenFolderPath={values.waitingFolderPath}
        defaultFolderPath={defaultFolders?.waitingFolderPath}
        onChange={(waitingFolderPath) => change({ waitingFolderPath })}
      />
      <FolderSetting
        label="Audio files"
        chosenFolderPath={values.audioFolderPath}
        defaultFolderPath={defaultFolders?.audioFolderPath}
        onChange={(audioFolderPath) => change({ audioFolderPath })}
      />
      <SettingNote>
        For audio saved outside the MP3 library. Must not be inside the Files to send folder.
      </SettingNote>
      <FolderSetting
        label="Videos"
        chosenFolderPath={values.videosFolderPath}
        defaultFolderPath={defaultFolders?.videosFolderPath}
        onChange={(videosFolderPath) => change({ videosFolderPath })}
      />
      <FolderSetting
        label="Other files"
        chosenFolderPath={values.filesFolderPath}
        defaultFolderPath={defaultFolders?.filesFolderPath}
        onChange={(filesFolderPath) => change({ filesFolderPath })}
      />
      <SettingNote>
        For direct links in Single link. Must not be inside the Files to send folder.
      </SettingNote>
    </SettingsGroup>
  );
}

/** How many downloads run at a time. */
function DownloadingGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Downloading">
      <SettingSelect
        label="Max active downloads"
        value={values.concurrentDownloadCount}
        options={CONCURRENT_DOWNLOAD_OPTIONS}
        onChange={(concurrentDownloadCount) => change({ concurrentDownloadCount })}
      />
      <SettingNote>The rest wait in the queue.</SettingNote>
    </SettingsGroup>
  );
}

/** Whether the computer is kept from falling asleep while the app works. */
function PowerGroup() {
  const { values, updateValues } = usePersistentSettingsSection(keepAwakeSettingsSection);
  return (
    <SettingsGroup title="Power">
      <SettingSwitch
        label="Keep computer awake while working"
        isOn={values.isKeptAwakeWhileWorking}
        onChange={(isKeptAwakeWhileWorking) => updateValues(() => ({ isKeptAwakeWhileWorking }))}
      />
      <SettingNote>While downloading, sending or organizing.</SettingNote>
    </SettingsGroup>
  );
}
