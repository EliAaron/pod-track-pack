import type { SoundQuality } from "@shared/downloads/download-settings";
import { CONVERSION_PROGRESS_ARGUMENTS } from "./conversion-progress";
import type { SoundFacts } from "./sound-facts";
import { createCoverArguments, createTagArguments, type SoundTags } from "./sound-tags";

/** The bitrates (kilobits per second) an MP3 file of the usual kind can have. */
const MP3_BITRATES_KILOBITS_PER_SECOND = [
  32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320,
] as const;

/** The sample rate encoded files get: the one every MP3 player plays. */
const ENCODED_SAMPLE_RATE_HERTZ = 44100;

/**
 * The loudness every file is brought to when loudness is evened, in LUFS: the usual level for podcasts.
 * A mono file gets 3 less, as it sounds that much louder at the same measured level.
 */
const EVEN_LOUDNESS_LUFS = { stereo: -16, mono: -19 } as const;

/** How sound is encoded to MP3 when it isn't kept as it is. */
export interface SoundEncoding {
  bitrateKilobitsPerSecond: number;
  /** 1 for mono, 2 for stereo. */
  soundChannelCount: 1 | 2;
  /** True brings the sound to the even loudness while encoding. */
  isLoudnessEvened: boolean;
}

/** What the choice of an encoding goes by. */
interface FetchedSoundTraits {
  /** True when the fetched sound is an MP3 already. */
  isMp3: boolean;
  facts: SoundFacts;
  /** The quality chosen in Settings for sound that is converted. */
  quality: SoundQuality;
  isLoudnessEvened: boolean;
}

/**
 * Chooses how fetched sound becomes the final MP3. Returns null for an MP3 that is kept as it is (no loss
 * of quality). Evening the loudness re-encodes: an MP3 then keeps about its own bitrate and channels.
 * Anything else is encoded at the chosen quality, never with more channels than it has.
 */
export function chooseSoundEncoding(sound: FetchedSoundTraits): SoundEncoding | null {
  const { isMp3, facts, quality, isLoudnessEvened } = sound;
  if (isMp3 && !isLoudnessEvened) {
    return null;
  }
  if (isMp3) {
    return {
      bitrateKilobitsPerSecond: findNearestMp3Bitrate(
        facts.bitrateKilobitsPerSecond ?? quality.bitrateKilobitsPerSecond,
      ),
      soundChannelCount: facts.soundChannelCount ?? quality.soundChannelCount,
      isLoudnessEvened,
    };
  }
  return {
    bitrateKilobitsPerSecond: quality.bitrateKilobitsPerSecond,
    soundChannelCount: facts.soundChannelCount === 1 ? 1 : quality.soundChannelCount,
    isLoudnessEvened,
  };
}

/** One run of ffmpeg that writes a final MP3 file. */
interface SoundConversion {
  inputFilePath: string;
  /** A JPEG to store as the file's cover; null for none. */
  coverFilePath: string | null;
  /** Any name will do: the file is written as MP3 whatever its extension. */
  outputFilePath: string;
  /** Null keeps the input's MP3 sound as it is. */
  encoding: SoundEncoding | null;
  tags: SoundTags;
}

/**
 * Returns ffmpeg's arguments for writing a final MP3 file in one run: the input's sound (kept or
 * encoded), the cover if there is one, and the tags, written fresh. The run writes its progress on its
 * standard output.
 */
export function createSoundConversionArguments(conversion: SoundConversion): string[] {
  const { coverFilePath } = conversion;
  return [
    "-hide_banner",
    "-nostdin",
    "-nostats",
    "-loglevel",
    "error",
    ...CONVERSION_PROGRESS_ARGUMENTS,
    "-y",
    "-i",
    conversion.inputFilePath,
    ...(coverFilePath === null ? [] : ["-i", coverFilePath]),
    "-map",
    "0:a:0",
    ...(coverFilePath === null ? [] : ["-map", "1:v:0"]),
    ...createSoundArguments(conversion.encoding),
    ...(coverFilePath === null ? [] : createCoverArguments()),
    ...createTagArguments(conversion.tags),
    "-f",
    "mp3",
    conversion.outputFilePath,
  ];
}

/** The arguments for the sound itself: copied as it is, or encoded to MP3 at a constant bitrate. */
function createSoundArguments(encoding: SoundEncoding | null): string[] {
  if (encoding === null) {
    return ["-c:a", "copy"];
  }
  const loudnessLufs =
    encoding.soundChannelCount === 1 ? EVEN_LOUDNESS_LUFS.mono : EVEN_LOUDNESS_LUFS.stereo;
  return [
    "-c:a",
    "libmp3lame",
    "-b:a",
    `${encoding.bitrateKilobitsPerSecond}k`,
    "-ac",
    String(encoding.soundChannelCount),
    "-ar",
    String(ENCODED_SAMPLE_RATE_HERTZ),
    ...(encoding.isLoudnessEvened ? ["-af", `loudnorm=I=${loudnessLufs}:TP=-1.5:LRA=11`] : []),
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
