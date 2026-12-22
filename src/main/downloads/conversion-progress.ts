/** ffmpeg's arguments that make it write how far a run is, as lines on its standard output. */
export const CONVERSION_PROGRESS_ARGUMENTS: readonly string[] = ["-progress", "pipe:1"];

/** A file's length in ffmpeg's report of it, e.g. "  Duration: 01:10:02.40, start: 0.025057, ...". */
const LENGTH_PATTERN = /Duration: (\d+):(\d\d):(\d\d(?:\.\d+)?)/;

/** The progress line that states how much sound a run has written so far, in microseconds. */
const WRITTEN_TIME_PATTERN = /^out_time_us=(\d+)$/;

/** The progress line that states how many bytes a run has written so far. */
const WRITTEN_SIZE_PATTERN = /^total_size=(\d+)$/;

const MICROSECONDS_PER_SECOND = 1_000_000;

/** Reads a sound file's length from what ffmpeg reports of it; null when the report doesn't state it. */
export function readSoundLengthSeconds(ffmpegReport: string): number | null {
  const match = LENGTH_PATTERN.exec(ffmpegReport);
  if (!match) {
    return null;
  }
  const [hours, minutes, seconds] = match.slice(1).map(Number);
  // The pattern has three groups, so all three are numbers
  return (hours as number) * 3600 + (minutes as number) * 60 + (seconds as number);
}

/**
 * Reads how far a conversion is (0 to 1) from one of the lines ffmpeg writes about its progress; null for
 * a line that doesn't tell, and for sound whose length is not known.
 */
export function readConvertedFraction(
  progressLine: string,
  lengthSeconds: number | null,
): number | null {
  const writtenMicroseconds = WRITTEN_TIME_PATTERN.exec(progressLine.trim())?.[1];
  if (writtenMicroseconds === undefined || lengthSeconds === null || lengthSeconds <= 0) {
    return null;
  }
  return Math.min(1, Number(writtenMicroseconds) / MICROSECONDS_PER_SECOND / lengthSeconds);
}

/**
 * Reads how many bytes a run has written so far from one of the lines ffmpeg writes about its progress;
 * null for a line that doesn't tell.
 */
export function readWrittenBytes(progressLine: string): number | null {
  const writtenBytes = WRITTEN_SIZE_PATTERN.exec(progressLine.trim())?.[1];
  return writtenBytes === undefined ? null : Number(writtenBytes);
}
