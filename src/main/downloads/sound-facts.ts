/** What ffmpeg reports of a sound file; each is null when its report doesn't say. */
export interface SoundFacts {
  /** The sound's format as ffmpeg names it, e.g. "mp3", "aac", "opus". */
  codecName: string | null;
  bitrateKilobitsPerSecond: number | null;
  /** 1 for mono, 2 for stereo and anything wider. */
  soundChannelCount: 1 | 2 | null;
}

/**
 * The line ffmpeg writes for a file's sound, e.g.
 * "Stream #0:0: Audio: mp3 (mp3float), 44100 Hz, stereo, fltp, 128 kb/s": its format, and its channels
 * (the third part after the format).
 */
const SOUND_STREAM_PATTERN = /Stream #\d+:\d+[^\n]*?: Audio: (\w+)[^,\n]*, \d+ Hz, ([^,\n]+)/;

/** The bitrate at the end of the sound's line, where ffmpeg states it. */
const STREAM_BITRATE_PATTERN = /, (\d+) kb\/s/;

/** The whole file's bitrate, in the line of its duration: stands in when the sound's line has none. */
const FILE_BITRATE_PATTERN = /Duration: [^\n]*bitrate: (\d+) kb\/s/;

/** Reads a sound file's facts from what ffmpeg reports when given the file as its input. */
export function readSoundFacts(ffmpegReport: string): SoundFacts {
  const streamMatch = SOUND_STREAM_PATTERN.exec(ffmpegReport);
  if (!streamMatch) {
    return { codecName: null, bitrateKilobitsPerSecond: null, soundChannelCount: null };
  }
  const streamLine = ffmpegReport.slice(streamMatch.index).split("\n")[0] ?? "";
  const bitrateText =
    STREAM_BITRATE_PATTERN.exec(streamLine)?.[1] ?? FILE_BITRATE_PATTERN.exec(ffmpegReport)?.[1];
  return {
    codecName: streamMatch[1] ?? null,
    bitrateKilobitsPerSecond: bitrateText === undefined ? null : Number(bitrateText),
    soundChannelCount: streamMatch[2]?.trim().startsWith("mono") ? 1 : 2,
  };
}
