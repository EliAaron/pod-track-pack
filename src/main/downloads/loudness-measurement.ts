import { CONVERSION_PROGRESS_ARGUMENTS } from "./conversion-progress";

/** How loud a sound file is, as ffmpeg measured it. */
export interface MeasuredLoudness {
  /** Its loudness over its whole length, in LUFS (the measure of how loud speech and music sound). */
  integratedLufs: number;
  /** Its loudest sample, in dB below full scale; null for a file that is silent throughout. */
  samplePeakDecibels: number | null;
}

/**
 * Returns ffmpeg's arguments for measuring a sound's loudness: its sound is decoded and measured, and
 * nothing is written. The run writes its progress on its standard output, and the measurement at the end
 * of its report.
 *
 * @param input What ffmpeg reads the sound from: a file's path, or ffmpeg's name of its standard input.
 */
export function createLoudnessMeasurementArguments(input: string): string[] {
  return [
    "-hide_banner",
    "-nostdin",
    "-nostats",
    ...CONVERSION_PROGRESS_ARGUMENTS,
    "-i",
    input,
    "-map",
    "0:a:0",
    "-af",
    "ebur128=peak=sample:framelog=quiet",
    "-f",
    "null",
    "-",
  ];
}

/** The summary's loudness line, e.g. "    I:         -17.2 LUFS". */
const INTEGRATED_LOUDNESS_PATTERN = /^\s*I:\s+(-?\d+(?:\.\d+)?) LUFS/m;

/** The summary's peak line, e.g. "    Peak:       -1.4 dBFS" ("-inf" for silence). */
const SAMPLE_PEAK_PATTERN = /^\s*Peak:\s+(-?\d+(?:\.\d+)?|-inf) dBFS/m;

/** Reads the measurement from the report of a measuring run; null when it holds none. */
export function readMeasuredLoudness(ffmpegReport: string): MeasuredLoudness | null {
  const summaryStart = ffmpegReport.lastIndexOf("Summary:");
  if (summaryStart === -1) {
    return null;
  }
  const summary = ffmpegReport.slice(summaryStart);
  const loudnessText = INTEGRATED_LOUDNESS_PATTERN.exec(summary)?.[1];
  const peakText = SAMPLE_PEAK_PATTERN.exec(summary)?.[1];
  if (loudnessText === undefined) {
    return null;
  }
  return {
    integratedLufs: Number(loudnessText),
    samplePeakDecibels: peakText === undefined || peakText === "-inf" ? null : Number(peakText),
  };
}
