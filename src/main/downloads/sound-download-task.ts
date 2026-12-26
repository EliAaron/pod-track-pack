import { getSoundQuality, type DownloadSettings } from "@shared/downloads/download-settings";
import { estimateSoundSizeBytes } from "@shared/episodes/size-estimate";
import type { SourceKindId } from "@shared/sources/source-kinds";
import type { HelperProgramProvider } from "../helper-programs/helper-program-provider";
import type { FetchedSound, SourceKind } from "../sources/source-kind";
import { ArrivingSoundFollower, type FollowingOutcome } from "./arriving-sound-follower";
import { readConvertedFraction, readSoundLengthSeconds } from "./conversion-progress";
import type { DownloadTask, DownloadTaskContext } from "./download-task";
import type { MeasuredLoudness } from "./loudness-measurement";
import {
  createMp3TargetPreparation,
  toMp3FileContents,
  type Mp3Destination,
  type Mp3Target,
  type Mp3TargetPreparation,
} from "./mp3-target";
import {
  changeGainOfKeptSound,
  measureLoudness,
  planSoundWritingBySettings,
  readSoundReport,
  writeMp3File,
  type FfmpegStep,
} from "./mp3-writing";
import type { SoundWritingPlan } from "./sound-conversion-arguments";
import type { FinishedSoundDownload, SoundDownloadRequest } from "./sound-download-request";
import { readSoundFacts } from "./sound-facts";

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
  /** The folder finished files wait in for the MP3 library. */
  getWaitingFolderPath: () => string;
  /** The folder MP3 files of their own are saved in; fails plainly where it can't be used. */
  getAudioFolderPath: () => string;
  /** Called once a file for the MP3 library is finished and in its place (not for a file of its own). */
  onFinished: (finished: FinishedSoundDownload) => void;
}

/**
 * Creates the download of one episode as a tagged MP3 file: its sound is fetched through its kind of
 * source, written as MP3 (kept as it is when it is one already) with fresh tags, and put in its album's
 * folder inside the waiting folder, or, as a file of its own, in the audio folder under its title.
 */
export function createSoundDownloadTask(
  request: SoundDownloadRequest,
  dependencies: SoundDownloadDependencies,
): DownloadTask {
  return {
    form: request.ownFileTags === null ? "sound" : "mp3File",
    subject: {
      episodeKey: request.episodeKey,
      channelId: request.channelId,
      title: request.ownFileTags?.title ?? request.episode.title,
      pageUrl: request.episode.pageUrl,
      albumName: request.ownFileTags?.album ?? request.albumName,
      chosenLibraryIds: request.chosenLibraryIds,
      qualityLabel: null,
      estimatedSizeBytes: estimateSoundSizeBytes(
        request.episode,
        request.kindId,
        getSoundQuality(dependencies.getSettings().soundQualityId),
      ),
    },
    run: (context) => downloadSound(request, dependencies, context),
  };
}

/** One run of a sound download: what each of its steps goes by. */
interface SoundDownloadRun {
  request: SoundDownloadRequest;
  dependencies: SoundDownloadDependencies;
  context: DownloadTaskContext;
  ffmpegPath: string;
  /** The settings as they were when the run started: every step goes by the same. */
  settings: DownloadSettings;
  target: Mp3TargetPreparation;
}

/**
 * Fetches the episode's sound and writes the tagged MP3 file (while the sound arrives where that can be
 * done, from the complete file otherwise), then tells that a file for the MP3 library is finished.
 * Returns the file's path.
 */
async function downloadSound(
  request: SoundDownloadRequest,
  dependencies: SoundDownloadDependencies,
  context: DownloadTaskContext,
): Promise<string> {
  // Before the sound: without ffmpeg the fetched sound couldn't be finished
  const ffmpegPath = await dependencies.helperPrograms.getProgramPath("ffmpeg", context.signal);
  const run = createRun(request, dependencies, context, ffmpegPath);
  const follower = createFollower(run);
  try {
    const fetchedSound = await fetchFollowedSound(run, follower);
    context.reportConverting();
    const finishedFile = await finishMp3File(run, fetchedSound, await follower.finish());
    if (request.ownFileTags === null) {
      tellFinished(dependencies, { request, ...finishedFile });
    }
    return finishedFile.filePath;
  } catch (error) {
    await follower.stop();
    await run.target.giveUp();
    throw error;
  }
}

function createRun(
  request: SoundDownloadRequest,
  dependencies: SoundDownloadDependencies,
  context: DownloadTaskContext,
  ffmpegPath: string,
): SoundDownloadRun {
  const settings = dependencies.getSettings();
  const target = createMp3TargetPreparation({
    request,
    destination: findDestination(request, dependencies, context),
    nameDateStyle: settings.nameDateStyle,
    getCoverFilePath: (pictureUrl, signal) =>
      dependencies.coverPictures.getCoverFilePath(pictureUrl, signal),
    signal: context.signal,
  });
  return { request, dependencies, context, ffmpegPath, settings, target };
}

/**
 * Returns where the request's file goes. Fails plainly, before anything is fetched, where the audio
 * folder of a file of its own can't be used.
 */
function findDestination(
  request: SoundDownloadRequest,
  dependencies: SoundDownloadDependencies,
  context: DownloadTaskContext,
): Mp3Destination {
  return request.ownFileTags === null
    ? { kind: "mp3Library", waitingFolderPath: dependencies.getWaitingFolderPath() }
    : {
        kind: "ownFile",
        tags: request.ownFileTags,
        audioFolderPath: dependencies.getAudioFolderPath(),
        temporaryFolderPath: context.temporaryFolderPath,
      };
}

/** Creates what works on the sound while it arrives. */
function createFollower(run: SoundDownloadRun): ArrivingSoundFollower {
  return new ArrivingSoundFollower({
    ffmpegPath: run.ffmpegPath,
    settings: run.settings,
    prepareTarget: (publishedAt) =>
      run.target.prepare(publishedAt ?? run.request.episode.publishedAt),
    reportConversionProgress: run.context.reportConversionProgress,
    signal: run.context.signal,
  });
}

/** Fetches the episode's sound, letting the follower read it as it arrives where the kind tells where. */
function fetchFollowedSound(
  run: SoundDownloadRun,
  follower: ArrivingSoundFollower,
): Promise<FetchedSound> {
  return run.dependencies.sourceKinds.get(run.request.kindId).fetchSound({
    episode: run.request.episode,
    targetFolderPath: run.context.temporaryFolderPath,
    onProgress: (progress) => {
      follower.noteFetchProgress(progress);
      run.context.reportFetchProgress(progress);
    },
    onArriving: (sound) => follower.follow(sound),
    signal: run.context.signal,
  });
}

/** An MP3 file that is finished and in its place. */
interface FinishedMp3File {
  filePath: string;
  /** When the episode came out (ISO time), as the file's name and date tag went by. */
  publishedAt: string | null;
}

/**
 * Finishes the MP3 file once the sound has arrived in full: writes it from the complete file unless it
 * was written while the sound arrived, then puts it where it goes.
 */
async function finishMp3File(
  run: SoundDownloadRun,
  fetchedSound: FetchedSound,
  outcome: FollowingOutcome,
): Promise<FinishedMp3File> {
  const target = await run.target.prepare(
    fetchedSound.publishedAt ?? run.request.episode.publishedAt,
  );
  if (outcome.kind !== "written") {
    const measuredLoudness = outcome.kind === "measured" ? outcome.loudness : null;
    await writeFromCompleteFile(run, { fetchedSound, target, measuredLoudness });
  }
  return { filePath: await target.place.finish(), publishedAt: target.publishedAt };
}

/** What writing the MP3 file from the complete fetched file goes by. */
interface CompleteFileWriting {
  fetchedSound: FetchedSound;
  target: Mp3Target;
  /** The sound's loudness, where it was measured while it arrived; null otherwise. */
  measuredLoudness: MeasuredLoudness | null;
}

/**
 * Writes the MP3 file from the complete fetched file, telling how far that is. Where loudness is evened
 * and the sound wasn't measured as it arrived, it is measured first (the first half of the progress).
 */
async function writeFromCompleteFile(
  run: SoundDownloadRun,
  writing: CompleteFileWriting,
): Promise<void> {
  const sound = { filePath: writing.fetchedSound.filePath };
  const step: FfmpegStep = { ffmpegPath: run.ffmpegPath, signal: run.context.signal };
  const report = await readSoundReport(sound, step);
  const lengthSeconds = readSoundLengthSeconds(report);
  const plan = await planFromCompleteFile(run, writing, { report, lengthSeconds });
  const progressSpan = { start: run.settings.isLoudnessEvened ? 0.5 : 0, end: 1 };
  await writeMp3File(sound, toMp3FileContents(writing.target, plan.encoding), {
    ...step,
    onProgressLine: createProgressLineReporter(run, lengthSeconds, progressSpan),
  });
  await changeGainOfKeptSound(writing.target.place.unfinishedFilePath, plan.mp3GainSteps);
}

/** What ffmpeg reported of the complete fetched file. */
interface FetchedFileReport {
  report: string;
  /** Null when the report doesn't state it. */
  lengthSeconds: number | null;
}

/** Plans the writing by what the complete file holds, measuring its loudness first where that is needed. */
async function planFromCompleteFile(
  run: SoundDownloadRun,
  writing: CompleteFileWriting,
  { report, lengthSeconds }: FetchedFileReport,
): Promise<SoundWritingPlan> {
  const facts = readSoundFacts(report);
  const loudness = run.settings.isLoudnessEvened
    ? (writing.measuredLoudness ??
      (await measureLoudness(
        { filePath: writing.fetchedSound.filePath },
        {
          ffmpegPath: run.ffmpegPath,
          signal: run.context.signal,
          onProgressLine: createProgressLineReporter(run, lengthSeconds, { start: 0, end: 0.5 }),
        },
      )))
    : null;
  return planSoundWritingBySettings(
    {
      // What ffmpeg reads in the file decides; the source's word stands in where ffmpeg can't tell
      isMp3: facts.codecName === null ? writing.fetchedSound.isMp3 : facts.codecName === "mp3",
      facts,
      loudness,
    },
    run.settings,
  );
}

/** The part of the download's conversion progress that one run of ffmpeg makes up. */
interface ProgressSpan {
  /** Where the run starts (0 to 1). */
  start: number;
  /** Where it ends (0 to 1). */
  end: number;
}

/**
 * Returns what passes a run's progress lines on as the download's conversion progress, within the run's
 * span of it. Nothing is told where the sound's length isn't known.
 */
function createProgressLineReporter(
  run: SoundDownloadRun,
  lengthSeconds: number | null,
  span: ProgressSpan,
): (progressLine: string) => void {
  return (progressLine) => {
    const runFraction = readConvertedFraction(progressLine, lengthSeconds);
    if (runFraction !== null) {
      run.context.reportConversionProgress(span.start + runFraction * (span.end - span.start));
    }
  };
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
