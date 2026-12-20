import { getSoundQuality, type DownloadSettings } from "@shared/downloads/download-settings";
import type { SourceKindId } from "@shared/sources/source-kinds";
import { PlainFailure } from "../failures/plain-failure";
import { runFfmpeg } from "../helper-programs/ffmpeg-runs";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { FetchedSound, SourceKind } from "../sources/source-kind";
import { readConvertedFraction, readSoundLengthSeconds } from "./conversion-progress";
import type { DownloadTask, DownloadTaskContext } from "./download-task";
import { toLocalDay, type LocalDay } from "./local-day";
import {
  chooseSoundEncoding,
  createSoundConversionArguments,
  type SoundEncoding,
} from "./sound-conversion-arguments";
import type { FinishedSoundDownload, SoundDownloadRequest } from "./sound-download-request";
import { readSoundFacts, type SoundFacts } from "./sound-facts";
import {
  giveUpSoundFilePlace,
  prepareSoundFilePlace,
  putFileInPlace,
} from "./sound-file-placement";
import { createSoundTags } from "./sound-tags";

/** What downloading an episode's sound works with. */
export interface SoundDownloadDependencies {
  /** The kinds of source, of which the request's one fetches the sound. */
  sourceKinds: { get(kindId: SourceKindId): Pick<SourceKind, "fetchSound"> };
  helperPrograms: HelperProgramProvider;
  /** Makes the small copy of a picture that goes into a file's tags; null when it can't be made. */
  coverPictures: {
    getCoverFilePath(pictureUrl: string, signal: AbortSignal): Promise<string | null>;
  };
  /** The download settings as they are when the download runs. */
  getSettings: () => DownloadSettings;
  /** The folder finished files wait in for the player. */
  getWaitingFolderPath: () => string;
  /** Called once the file is finished and in its place. */
  onFinished: (finished: FinishedSoundDownload) => void;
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
 * Creates the download of one episode as a tagged MP3 file: its sound is fetched through its kind of
 * source, written as MP3 (kept as it is when it is one already) with fresh tags, and put in its album's
 * folder inside the waiting folder.
 */
export function createSoundDownloadTask(
  request: SoundDownloadRequest,
  dependencies: SoundDownloadDependencies,
): DownloadTask {
  return {
    form: "sound",
    subject: {
      episodeKey: request.episodeKey,
      channelId: request.channelId,
      title: request.episode.title,
      albumName: request.albumName,
      videoQualityLabel: null,
    },
    run: (context) => downloadSound(request, dependencies, context),
  };
}

/** Fetches the episode's sound, writes the tagged MP3 file, and tells that it is finished. */
async function downloadSound(
  request: SoundDownloadRequest,
  dependencies: SoundDownloadDependencies,
  context: DownloadTaskContext,
): Promise<string> {
  const { signal } = context;
  // Before the sound: without ffmpeg the fetched sound couldn't be finished
  const ffmpegPath = await dependencies.helperPrograms.getProgramPath("ffmpeg", signal);
  const fetchedSound = await dependencies.sourceKinds.get(request.kindId).fetchSound({
    episode: request.episode,
    targetFolderPath: context.temporaryFolderPath,
    onProgress: context.reportFetchProgress,
    signal,
  });
  context.reportConverting();
  const publishedAt = fetchedSound.publishedAt ?? request.episode.publishedAt;
  const filePath = await writeTaggedMp3({
    request,
    dependencies,
    ffmpegPath,
    fetchedSound,
    publishedAt,
    signal,
    reportConversionProgress: context.reportConversionProgress,
  });
  tellFinished(dependencies, { request, filePath, publishedAt });
  return filePath;
}

/** Everything the writing of the final file goes by. */
interface Mp3Writing {
  request: SoundDownloadRequest;
  dependencies: SoundDownloadDependencies;
  ffmpegPath: string;
  fetchedSound: FetchedSound;
  /** When the episode came out (ISO time), as exactly as it is known. */
  publishedAt: string | null;
  signal: AbortSignal;
  /** Tells how far the writing is (0 to 1). */
  reportConversionProgress: (convertedFraction: number) => void;
}

/**
 * Writes the fetched sound as the tagged MP3 file, under an unfinished name that becomes the real one
 * once the file is complete. Returns the finished file's path.
 */
async function writeTaggedMp3(writing: Mp3Writing): Promise<string> {
  const { request, dependencies } = writing;
  const publishedDay = toLocalDay(writing.publishedAt);
  const place = await prepareSoundFilePlace({
    waitingFolderPath: dependencies.getWaitingFolderPath(),
    albumName: request.albumName,
    title: request.episode.title,
    publishedDay,
  });
  try {
    const fetchedSoundReport = await readFetchedSoundReport(writing);
    const conversionArguments = await prepareConversion(writing, {
      outputFilePath: place.unfinishedFilePath,
      publishedDay,
      facts: readSoundFacts(fetchedSoundReport),
    });
    await convertSound(writing, conversionArguments, readSoundLengthSeconds(fetchedSoundReport));
    await putFileInPlace(place);
  } catch (error) {
    await giveUpSoundFilePlace(place);
    throw error;
  }
  return place.finalFilePath;
}

/** What the final file is written from, besides the fetched sound and the request. */
interface ConversionTarget {
  outputFilePath: string;
  publishedDay: LocalDay | null;
  /** What ffmpeg reports of the fetched sound. */
  facts: SoundFacts;
}

/** Gathers what the final file is made of (its cover, encoding, and tags) as ffmpeg's arguments. */
async function prepareConversion(writing: Mp3Writing, target: ConversionTarget): Promise<string[]> {
  const { request, dependencies, signal } = writing;
  return createSoundConversionArguments({
    inputFilePath: writing.fetchedSound.filePath,
    coverFilePath:
      request.pictureUrl === null
        ? null
        : await dependencies.coverPictures.getCoverFilePath(request.pictureUrl, signal),
    outputFilePath: target.outputFilePath,
    encoding: chooseEncoding(writing, target.facts),
    tags: createSoundTags({
      albumName: request.albumName,
      title: request.episode.title,
      publishedDay: target.publishedDay,
      isDatePutBeforeTitle: request.isDatePutBeforeTitle,
    }),
  });
}

/** Chooses how the fetched sound becomes the final MP3, by what it is and by the settings. */
function chooseEncoding(writing: Mp3Writing, facts: SoundFacts): SoundEncoding | null {
  const { fetchedSound } = writing;
  const settings = writing.dependencies.getSettings();
  return chooseSoundEncoding({
    // What ffmpeg reads in the file decides; the source's word stands in where ffmpeg can't tell
    isMp3: facts.codecName === null ? fetchedSound.isMp3 : facts.codecName === "mp3",
    facts,
    quality: getSoundQuality(settings.soundQualityId),
    isLoudnessEvened: settings.isLoudnessEvened,
  });
}

/**
 * Asks ffmpeg what the fetched file holds and returns its report (given a file and nothing to do, it
 * reports the file).
 */
async function readFetchedSoundReport(writing: Mp3Writing): Promise<string> {
  const report = await runFfmpeg(
    writing.ffmpegPath,
    ["-hide_banner", "-nostdin", "-i", writing.fetchedSound.filePath],
    writing.signal,
  );
  return report.errorOutput;
}

/**
 * Runs the conversion, telling how far it is where the sound's length is known; a failed one is logged
 * in full and fails with a plain reason.
 */
async function convertSound(
  writing: Mp3Writing,
  conversionArguments: readonly string[],
  lengthSeconds: number | null,
): Promise<void> {
  const reportProgressLine = (progressLine: string) => {
    const convertedFraction = readConvertedFraction(progressLine, lengthSeconds);
    if (convertedFraction !== null) {
      writing.reportConversionProgress(convertedFraction);
    }
  };
  const result = await runFfmpeg(
    writing.ffmpegPath,
    conversionArguments,
    writing.signal,
    reportProgressLine,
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

/** Tells that the file is finished. A failure of whoever listens doesn't undo a finished download. */
function tellFinished(
  dependencies: SoundDownloadDependencies,
  finished: FinishedSoundDownload,
): void {
  try {
    dependencies.onFinished(finished);
  } catch (error) {
    console.error("A finished download could not be passed on.", error);
  }
}
