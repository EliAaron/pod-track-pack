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
        ? "Every podcast's MP3 is kept as it comes."
        : `About ${Math.round((bitrate * 3600) / 8 / 1000)} MB an hour at most.`,
  }));

const NAME_DATE_STYLE_OPTIONS: readonly SettingOption<NameDateStyle>[] = [
  {
    value: "dayAndMonth",
    label: "Day and month (07.12)",
    description: "Short. Names from different months don't sort in date order.",
  },
  {
    value: "fullDate",
    label: "Full date (2026-12-07)",
    description: "Names sort in date order.",
  },
  { value: "none", label: "No date", description: "The title alone." },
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
 * finished files, audio files, and videos go to, how many downloads run at a time, and whether YouTube
 * downloads may use Firefox's sign-in.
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
      <YoutubeSignInGroup />
    </SettingsPage>
  );
}

/** The highest quality a file is kept in, and the quality sound is converted to. */
function QualityGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Quality">
      <SettingSelect
        label="Highest quality"
        value={values.highestBitrateKilobitsPerSecond}
        options={HIGHEST_BITRATE_OPTIONS}
        onChange={(highestBitrateKilobitsPerSecond) => change({ highestBitrateKilobitsPerSecond })}
      />
      <SettingNote>
        A podcast&apos;s MP3 above it is made smaller, which takes about a minute for an hour of
        sound; one at or below it is kept as it is.
      </SettingNote>
      <SettingSelect
        label="Quality of converted sound"
        value={values.soundQualityId}
        options={SOUND_QUALITY_OPTIONS}
        onChange={(soundQualityId) => change({ soundQualityId })}
      />
      <SettingNote>
        For YouTube and other sound that is not MP3 already, never above the highest quality.
      </SettingNote>
    </SettingsGroup>
  );
}

/** Whether every file is brought to the same loudness. */
function LoudnessGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Loudness">
      <SettingSwitch
        label="Even loudness"
        isOn={values.isLoudnessEvened}
        onChange={(isLoudnessEvened) => change({ isLoudnessEvened })}
      />
      <SettingNote>
        Brings every episode to the same loudness: measuring takes about half a minute for an hour
        of sound. A podcast&apos;s MP3 is not converted for it; its volume is changed in steps of
        1.5 dB.
      </SettingNote>
    </SettingsGroup>
  );
}

/** How an episode's file is named: the date its name starts with. */
function NamesGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Names">
      <SettingSelect
        label="Date at the start of names"
        value={values.nameDateStyle}
        options={NAME_DATE_STYLE_OPTIONS}
        onChange={(nameDateStyle) => change({ nameDateStyle })}
      />
      <SettingNote>
        An episode&apos;s file is named by the day it came out and its title, and its title tag is
        the same name, so an MP3 player shows what the file is called.
      </SettingNote>
    </SettingsGroup>
  );
}

/** Where finished files wait for the MP3 library, and where audio files and videos are saved. */
function FoldersGroup({ values, change }: DownloadSettingsChanger) {
  const defaultFolders = useDefaultFolders();
  return (
    <SettingsGroup title="Folders">
      <FolderSetting
        label="Finished files wait for the MP3 library in"
        chosenFolderPath={values.waitingFolderPath}
        defaultFolderPath={defaultFolders?.waitingFolderPath}
        onChange={(waitingFolderPath) => change({ waitingFolderPath })}
      />
      <FolderSetting
        label="Audio files are saved in"
        chosenFolderPath={values.audioFolderPath}
        defaultFolderPath={defaultFolders?.audioFolderPath}
        onChange={(audioFolderPath) => change({ audioFolderPath })}
      />
      <SettingNote>
        The MP3 files and original audio saved from a single link, which aren&apos;t sent to the MP3
        library; so this folder can&apos;t be inside the waiting folder.
      </SettingNote>
      <FolderSetting
        label="Videos are saved in"
        chosenFolderPath={values.videosFolderPath}
        defaultFolderPath={defaultFolders?.videosFolderPath}
        onChange={(videosFolderPath) => change({ videosFolderPath })}
      />
    </SettingsGroup>
  );
}

/** How many downloads run at a time. */
function DownloadingGroup({ values, change }: DownloadSettingsChanger) {
  return (
    <SettingsGroup title="Downloading">
      <SettingSelect
        label="Downloads at a time"
        value={values.concurrentDownloadCount}
        options={CONCURRENT_DOWNLOAD_OPTIONS}
        onChange={(concurrentDownloadCount) => change({ concurrentDownloadCount })}
      />
      <SettingNote>The others wait their turn on the Downloads screen.</SettingNote>
    </SettingsGroup>
  );
}
