import { NO_BITRATE_LIMIT, type SoundQuality } from "@shared/downloads/download-settings";
import { CONVERSION_PROGRESS_ARGUMENTS } from "./conversion-progress";
import type { MeasuredLoudness } from "./loudness-measurement";
import { MP3_GAIN_STEP_DECIBELS } from "./mp3-gain";
import type { SoundFacts } from "./sound-facts";
import { createCoverArguments, createTagArguments, type SoundTags } from "./sound-tags";

/** The bitrates (kilobits per second) an MP3 file of the usual kind can have. */
const MP3_BITRATES_KILOBITS_PER_SECOND = [
  32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320,
] as const;

/** The sample rate encoded files get: the one every MP3 player plays. */
const ENCODED_SAMPLE_RATE_HERTZ = 44100;

/**
 * How hard the MP3 encoder works on each frame (0 most, 9 least): 7 encodes about a third faster than its
 * default, with no difference to hear in speech at the bitrates used here.
 */
const ENCODER_EFFORT_LEVEL = 7;

/**
 * The loudness every file is brought to when loudness is evened, in LUFS: the usual level for podcasts.
 * A mono file gets 3 less, as it sounds that much louder at the same measured level.
 */
const EVEN_LOUDNESS_LUFS = { stereo: -16, mono: -19 } as const;

/** The loudest a sample may become when a file is made louder, in dB below full scale. */
const HIGHEST_PEAK_DECIBELS = -1;

/**
 * How many pieces of the sound ffmpeg may hold read ahead. With its default (8), a run with the cover as
 * a second input reads sound that comes through a pipe about 80 times slower than it copies it.
 */
const SOUND_INPUT_QUEUE_PACKETS = 4096;

/** How sound is encoded to MP3 when it isn't kept as it is. */
export interface SoundEncoding {
  bitrateKilobitsPerSecond: number;
  /** 1 for mono, 2 for stereo. */
  soundChannelCount: 1 | 2;
  /** How much louder (or, below 0, quieter) the sound is made while encoding, in dB. */
  volumeChangeDecibels: number;
}

/** How the final MP3 file is written from the fetched sound. */
export interface SoundWritingPlan {
  /** Null keeps an MP3's sound as it is. */
  encoding: SoundEncoding | null;
  /**
   * For sound kept as it is: by how many steps of 1.5 dB its frames' gain is changed afterwards, to even
   * its loudness without encoding it again (0 for no change).
   */
  mp3GainSteps: number;
}

/** What the plan goes by. */
interface FetchedSoundTraits {
  /** True when the fetched sound is an MP3 already. */
  isMp3: boolean;
  facts: SoundFacts;
  /** The quality chosen in Settings for sound that is converted. */
  quality: SoundQuality;
  /** The highest bitrate a finished file may have; `NO_BITRATE_LIMIT` for none. */
  highestBitrateKilobitsPerSecond: number;
  /** How loud the fetched sound is, where its loudness is to be evened; null otherwise. */
  loudness: MeasuredLoudness | null;
}

/**
 * Plans how fetched sound becomes the final MP3:
 * - an MP3 at or below the highest bitrate is kept as it is (no loss of quality); its loudness, where it
 *   is evened, is changed afterwards in steps of 1.5 dB without encoding it again;
 * - an MP3 above the highest bitrate is encoded at it, keeping its channels;
 * - anything else is encoded at the chosen quality (never above the highest bitrate, never with more
 *   channels than it has).
 * Where sound is encoded, its loudness is evened while encoding. A file is never made so loud that its
 * loudest sample goes above -1 dB.
 */
export function planSoundWriting(sound: FetchedSoundTraits): SoundWritingPlan {
  const { isMp3, facts, quality, highestBitrateKilobitsPerSecond: highest } = sound;
  const soundChannelCount = isMp3
    ? (facts.soundChannelCount ?? quality.soundChannelCount)
    : facts.soundChannelCount === 1
      ? 1
      : quality.soundChannelCount;
  const volumeChangeDecibels =
    sound.loudness === null ? 0 : findEvenLoudnessChange(sound.loudness, soundChannelCount);
  const isAboveHighest =
    highest !== NO_BITRATE_LIMIT &&
    facts.bitrateKilobitsPerSecond !== null &&
    facts.bitrateKilobitsPerSecond > highest;
  if (isMp3 && !isAboveHighest) {
    return {
      encoding: null,
      mp3GainSteps: Math.trunc(volumeChangeDecibels / MP3_GAIN_STEP_DECIBELS),
    };
  }
  const wantedBitrate = isMp3 ? highest : quality.bitrateKilobitsPerSecond;
  return {
    encoding: {
      bitrateKilobitsPerSecond: findNearestMp3Bitrate(
        highest === NO_BITRATE_LIMIT ? wantedBitrate : Math.min(wantedBitrate, highest),
      ),
      soundChannelCount,
      volumeChangeDecibels,
    },
    mp3GainSteps: 0,
  };
}

/**
 * Returns how much louder (below 0: quieter) sound must become to reach the even loudness, in dB, never
 * so much that its loudest sample goes above the highest peak.
 */
function findEvenLoudnessChange(loudness: MeasuredLoudness, soundChannelCount: 1 | 2): number {
  const targetLufs = soundChannelCount === 1 ? EVEN_LOUDNESS_LUFS.mono : EVEN_LOUDNESS_LUFS.stereo;
  const change = targetLufs - loudness.integratedLufs;
  if (change <= 0) {
    return change;
  }
  if (loudness.samplePeakDecibels === null) {
    // Silence throughout: nothing to bring up
    return 0;
  }
  return Math.max(0, Math.min(change, HIGHEST_PEAK_DECIBELS - loudness.samplePeakDecibels));
}

/** The final MP3 file one run of ffmpeg writes: where, and with what besides the sound. */
export interface Mp3FileContents {
  /** Any name will do: the file is written as MP3 whatever its extension. */
  outputFilePath: string;
  /** A JPEG to store as the file's cover; null for none. */
  coverFilePath: string | null;
  /** Null keeps the input's MP3 sound as it is. */
  encoding: SoundEncoding | null;
  tags: SoundTags;
}

/**
 * Returns ffmpeg's arguments for writing a final MP3 file in one run: the input's sound (kept or
 * encoded), the cover if there is one, and the tags, written fresh. The run writes its progress on its
 * standard output.
 *
 * @param input What ffmpeg reads the sound from: a file's path, or ffmpeg's name of its standard input.
 */
export function createSoundConversionArguments(input: string, file: Mp3FileContents): string[] {
  const { coverFilePath } = file;
  return [
    "-hide_banner",
    "-nostdin",
    "-nostats",
    "-loglevel",
    "error",
    ...CONVERSION_PROGRESS_ARGUMENTS,
    "-y",
    "-thread_queue_size",
    String(SOUND_INPUT_QUEUE_PACKETS),
    "-i",
    input,
    ...(coverFilePath === null ? [] : ["-i", coverFilePath]),
    "-map",
    "0:a:0",
    ...(coverFilePath === null ? [] : ["-map", "1:v:0"]),
    ...createSoundArguments(file.encoding),
    ...(coverFilePath === null ? [] : createCoverArguments()),
    ...createTagArguments(file.tags),
    "-f",
    "mp3",
    file.outputFilePath,
  ];
}

/**
 * The arguments for the sound itself: copied as it is, or encoded to MP3 at a constant bitrate (made
 * louder or quieter on the way, where its loudness is evened).
 */
function createSoundArguments(encoding: SoundEncoding | null): string[] {
  if (encoding === null) {
    return ["-c:a", "copy"];
  }
  return [
    "-c:a",
    "libmp3lame",
    "-compression_level",
    String(ENCODER_EFFORT_LEVEL),
    "-b:a",
    `${encoding.bitrateKilobitsPerSecond}k`,
    "-ac",
    String(encoding.soundChannelCount),
    "-ar",
    String(ENCODED_SAMPLE_RATE_HERTZ),
    ...(encoding.volumeChangeDecibels === 0
      ? []
      : ["-af", `volume=${encoding.volumeChangeDecibels.toFixed(1)}dB`]),
  ];
}

/** Returns the MP3 bitrate nearest to a bitrate (the higher of two equally near). */
function findNearestMp3Bitrate(bitrateKilobitsPerSecond: number): number {
  return MP3_BITRATES_KILOBITS_PER_SECOND.reduce((nearest, candidate) =>
    Math.abs(candidate - bitrateKilobitsPerSecond) <= Math.abs(nearest - bitrateKilobitsPerSecond)
      ? candidate
      : nearest,
  );
}
