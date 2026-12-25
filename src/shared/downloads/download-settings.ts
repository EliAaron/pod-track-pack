import { z } from "zod";
import {
  completeObject,
  numberInRangeSetting,
  oneOfSetting,
} from "@shared/settings/setting-schemas";
import { defineSettingsSection } from "@shared/settings/settings-section";

/** A quality that sound which is not MP3 already (e.g. YouTube's) is converted at. */
export interface SoundQuality {
  id: string;
  label: string;
  /** What it suits, in a few words. */
  description: string;
  bitrateKilobitsPerSecond: number;
  /** 1 for mono, 2 for stereo. */
  soundChannelCount: 1 | 2;
}

/** The qualities to choose from, smallest files first. */
export const SOUND_QUALITIES = [
  {
    id: "speechSmall",
    label: "48 kbps mono",
    description: "Speech, smallest files. 22 MB per hour.",
    bitrateKilobitsPerSecond: 48,
    soundChannelCount: 1,
  },
  {
    id: "speech",
    label: "64 kbps mono",
    description: "Speech. 29 MB per hour.",
    bitrateKilobitsPerSecond: 64,
    soundChannelCount: 1,
  },
  {
    id: "speechStereo",
    label: "96 kbps stereo",
    description: "Speech with some music. 43 MB per hour.",
    bitrateKilobitsPerSecond: 96,
    soundChannelCount: 2,
  },
  {
    id: "music",
    label: "128 kbps stereo",
    description: "Music. 58 MB per hour.",
    bitrateKilobitsPerSecond: 128,
    soundChannelCount: 2,
  },
  {
    id: "musicHigh",
    label: "192 kbps stereo",
    description: "Music, high quality. 86 MB per hour.",
    bitrateKilobitsPerSecond: 192,
    soundChannelCount: 2,
  },
] as const satisfies readonly SoundQuality[];

/** The id of one of the sound qualities. */
export type SoundQualityId = (typeof SOUND_QUALITIES)[number]["id"];

const DEFAULT_SOUND_QUALITY_ID: SoundQualityId = "music";

/**
 * The highest bitrates (kilobits per second) a finished MP3 file may have, to choose from: a podcast's own
 * MP3 above it is encoded again at it, and converted sound never goes above it. `NO_BITRATE_LIMIT` keeps
 * every file as it comes.
 */
export const HIGHEST_BITRATE_CHOICES = [64, 96, 128, 160, 192, 256, 320, 0] as const;

/** One of the highest bitrates to choose from. */
export type HighestBitrate = (typeof HIGHEST_BITRATE_CHOICES)[number];

/** The highest bitrate that stands for no limit. */
export const NO_BITRATE_LIMIT: HighestBitrate = 0;

/** How many downloads may run at a time. */
export const CONCURRENT_DOWNLOADS_RANGE = { minimum: 1, maximum: 6 } as const;

/**
 * How the day an episode came out starts its name (its file's name and its title tag alike): as day and
 * month ("07.12 Title"), as the full date ("2026-12-07 Title"), or not at all.
 */
export const NAME_DATE_STYLES = ["dayAndMonth", "fullDate", "none"] as const;

/** One of the ways the day starts an episode's name. */
export type NameDateStyle = (typeof NAME_DATE_STYLES)[number];

/** Returns a sound quality by its id. */
export function getSoundQuality(soundQualityId: SoundQualityId): SoundQuality {
  // Cast: every id has its quality
  return SOUND_QUALITIES.find((quality) => quality.id === soundQualityId) as SoundQuality;
}

/**
 * The download settings: where finished files wait, where videos, audio files, and other files go, and how
 * sound is converted. An empty folder path stands for the app's default folder (see the folders feature).
 */
export const downloadSettingsSection = defineSettingsSection(
  "downloads",
  completeObject({
    /** The folder finished MP3 files wait in for the MP3 library; empty for the default. */
    waitingFolderPath: z.string().catch(""),
    /** The folder video files are saved in; empty for the default. */
    videosFolderPath: z.string().catch(""),
    /** The folder audio files of their own are saved in (not sent to the MP3 library); empty for the default. */
    audioFolderPath: z.string().catch(""),
    /** The folder the files of other links are saved in; empty for the default. */
    filesFolderPath: z.string().catch(""),
    soundQualityId: oneOfSetting(
      SOUND_QUALITIES.map((quality) => quality.id),
      DEFAULT_SOUND_QUALITY_ID,
    ),
    concurrentDownloadCount: numberInRangeSetting(CONCURRENT_DOWNLOADS_RANGE, 3),
    /** The highest bitrate a finished MP3 file may have (see `HIGHEST_BITRATE_CHOICES`). */
    highestBitrateKilobitsPerSecond: oneOfSetting(HIGHEST_BITRATE_CHOICES, 128),
    /** Every file is brought to the same loudness. */
    isLoudnessEvened: z.boolean().catch(false),
    /** How the day an episode came out starts its name (see `NAME_DATE_STYLES`). */
    nameDateStyle: oneOfSetting(NAME_DATE_STYLES, "dayAndMonth"),
  }),
);

/** The download settings' values. */
export type DownloadSettings = typeof downloadSettingsSection.defaults;
