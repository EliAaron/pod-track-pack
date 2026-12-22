import { readFile, writeFile } from "node:fs/promises";
import type { Readable } from "node:stream";
import { getSoundQuality, type DownloadSettings } from "@shared/downloads/download-settings";
import { PlainFailure } from "../failures/plain-failure";
import { FFMPEG_STANDARD_INPUT, runFfmpeg } from "../helper-programs/ffmpeg-runs";
import type { ProgramRunResult } from "../processes/run-program";
import {
  createLoudnessMeasurementArguments,
  readMeasuredLoudness,
  type MeasuredLoudness,
} from "./loudness-measurement";
import { changeMp3Gain } from "./mp3-gain";
import {
  createSoundConversionArguments,
  planSoundWriting,
  type Mp3FileContents,
  type SoundWritingPlan,
} from "./sound-conversion-arguments";
import type { SoundFacts } from "./sound-facts";

// The steps of writing an episode's MP3 file, each a run of ffmpeg on the fetched sound.

/** Where a step reads the sound from: a file, or a stream that is passed to ffmpeg as it is read. */
type SoundInput = { filePath: string } | { stream: Readable };

/** What a step's run of ffmpeg goes by. */
export interface FfmpegStep {
  ffmpegPath: string;
  signal: AbortSignal;
  /** Called with each line of the run's progress (see `CONVERSION_PROGRESS_ARGUMENTS`). */
  onProgressLine?: (progressLine: string) => void;
}

/** The reasons shown for ffmpeg's failures that have a known cause, by what its report says. */
const CONVERSION_FAILURE_REASONS: readonly (readonly [reportPattern: RegExp, reason: string])[] = [
  [/No space left on device/i, "There is no room left on the disk for the file."],
  [/Permission denied/i, "The file's folder can't be written to."],
  [
    /Invalid data found when processing input|does not contain any stream|matches no streams/i,
    "The fetched file isn't sound that can be read.",
  ],
];

/**
 * Asks ffmpeg what a sound holds and returns its report (given an input and nothing to do, ffmpeg reports
 * the input). Of a streamed sound, ffmpeg reads only the start.
 */
export async function readSoundReport(sound: SoundInput, step: FfmpegStep): Promise<string> {
  const report = await runFfmpeg(
    step.ffmpegPath,
    ["-hide_banner", "-nostdin", "-i", nameInput(sound)],
    {
      signal: step.signal,
      input: readInputStream(sound),
    },
  );
  return report.errorOutput;
}

/**
 * Measures how loud a sound is, by decoding all of it. Null when it can't be measured: the file then keeps
 * its loudness.
 */
export async function measureLoudness(
  sound: SoundInput,
  step: FfmpegStep,
): Promise<MeasuredLoudness | null> {
  const result = await runOnWholeSound(
    sound,
    createLoudnessMeasurementArguments(nameInput(sound)),
    step,
  );
  const loudness = result.exitCode === 0 ? readMeasuredLoudness(result.errorOutput) : null;
  if (loudness === null) {
    console.warn("The loudness of the sound could not be measured.", result.errorOutput);
  }
  return loudness;
}

/** Plans how the sound becomes the final MP3 by the download settings (see `planSoundWriting`). */
export function planSoundWritingBySettings(
  sound: { isMp3: boolean; facts: SoundFacts; loudness: MeasuredLoudness | null },
  settings: DownloadSettings,
): SoundWritingPlan {
  return planSoundWriting({
    ...sound,
    quality: getSoundQuality(settings.soundQualityId),
    highestBitrateKilobitsPerSecond: settings.highestBitrateKilobitsPerSecond,
  });
}

/**
 * Writes the final MP3 file from the sound in one run of ffmpeg. A failed run is logged in full and fails
 * with a plain reason.
 */
export async function writeMp3File(
  sound: SoundInput,
  file: Mp3FileContents,
  step: FfmpegStep,
): Promise<void> {
  const result = await runOnWholeSound(
    sound,
    createSoundConversionArguments(nameInput(sound), file),
    step,
  );
  if (result.exitCode !== 0) {
    console.error("ffmpeg could not write the MP3 file.", result.errorOutput);
    const knownReason = CONVERSION_FAILURE_REASONS.find(([reportPattern]) =>
      reportPattern.test(result.errorOutput),
    );
    throw new PlainFailure(
      knownReason ? knownReason[1] : "The sound couldn't be written as an MP3 file.",
    );
  }
}

/**
 * Changes the loudness of a finished MP3 file whose sound was kept as it is, by steps of 1.5 dB, without
 * encoding it again. A file of a kind whose gain can't be changed this way keeps its loudness.
 */
export async function changeGainOfKeptSound(filePath: string, gainSteps: number): Promise<void> {
  if (gainSteps === 0) {
    return;
  }
  const fileBytes = new Uint8Array(await readFile(filePath));
  const outcome = changeMp3Gain(fileBytes, gainSteps);
  if (outcome.isChanged) {
    await writeFile(filePath, fileBytes);
  } else {
    console.warn(`The loudness of "${filePath}" could not be changed (${outcome.reason}).`);
  }
}

/**
 * Runs ffmpeg on all of a sound. Fails where ffmpeg ended well before it read a streamed sound to its end:
 * what it did then holds only part of the sound.
 */
async function runOnWholeSound(
  sound: SoundInput,
  ffmpegArguments: readonly string[],
  step: FfmpegStep,
): Promise<ProgramRunResult> {
  const stream = readInputStream(sound);
  const result = await runFfmpeg(step.ffmpegPath, ffmpegArguments, {
    signal: step.signal,
    // Progress lines that nobody reads aren't kept either
    onStandardOutputLine: step.onProgressLine ?? (() => undefined),
    input: stream,
  });
  if (stream && result.exitCode === 0 && !stream.readableEnded) {
    throw new Error("ffmpeg ended before it read the sound to its end.");
  }
  return result;
}

/** How ffmpeg's arguments name the sound's input. */
function nameInput(sound: SoundInput): string {
  return "filePath" in sound ? sound.filePath : FFMPEG_STANDARD_INPUT;
}

function readInputStream(sound: SoundInput): Readable | undefined {
  return "stream" in sound ? sound.stream : undefined;
}
