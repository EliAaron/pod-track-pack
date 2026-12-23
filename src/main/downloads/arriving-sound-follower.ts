import { Readable } from "node:stream";
import type { DownloadSettings } from "@shared/downloads/download-settings";
import {
  readFileStart,
  readGrowingFile,
  waitForGrowingFileSize,
  type GrowingFile,
} from "../files/growing-file";
import type { DownloadProgress } from "../network/web-file-downloads";
import type { ArrivingSound } from "../sources/source-kind";
import type { MeasuredLoudness } from "./loudness-measurement";
import { toMp3FileContents, type Mp3Target } from "./mp3-target";
import {
  measureLoudness,
  planSoundWritingBySettings,
  readSoundReport,
  writeMp3File,
  type FfmpegStep,
} from "./mp3-writing";
import { readSoundFacts, type SoundFacts } from "./sound-facts";

/**
 * How much of the sound's start ffmpeg is shown to tell what it is; shown more once where that told
 * nothing (an MP3's tags can hold a large picture before its sound).
 */
const PROBED_START_BYTES = [2 * 1024 * 1024, 8 * 1024 * 1024] as const;

/** What following the sound works with. */
interface SoundFollowingJob {
  ffmpegPath: string;
  /** The settings the whole download goes by. */
  settings: DownloadSettings;
  /** Prepares the final file's target, with the time the episode came out where the fetch told it. */
  prepareTarget: (publishedAt: string | null) => Promise<Mp3Target>;
  /** Tells how far the writing is (0 to 1). */
  reportConversionProgress: (convertedFraction: number) => void;
  /** The download's own: stops the following with the download. */
  signal: AbortSignal;
}

/**
 * What following the sound did by the time it had arrived in full: "none" (the MP3 file is still to be
 * written, from the complete file), "written" (the MP3 file is complete, in the target's unfinished
 * place), or "measured" (the sound's loudness is known; the file is still to be written).
 */
export type FollowingOutcome =
  { kind: "none" } | { kind: "written" } | { kind: "measured"; loudness: MeasuredLoudness };

const NOTHING_DONE: FollowingOutcome = { kind: "none" };

/**
 * Works on an episode's sound while it is still arriving, to save time: writes the final MP3 file from it
 * as it comes in, or, where loudness is evened, measures it (which must be done before it is written).
 * Gives up quietly wherever that can't be done (the sound's kind can't be read before it is complete, or
 * the fetch starts over in another file): the file is then written from the complete sound, as without it.
 */
export class ArrivingSoundFollower {
  private following: Promise<FollowingOutcome> | null = null;
  private readonly stopper = new AbortController();
  /** How much of the sound is coming, as the fetch last told it. */
  private totalBytes: number | null = null;
  private tellArrived: () => void = () => undefined;
  private tellNotArriving: (reason: Error) => void = () => undefined;
  /** Settles once the sound has arrived in full, or won't. */
  private readonly arrival = new Promise<void>((resolve, reject) => {
    this.tellArrived = resolve;
    this.tellNotArriving = reject;
  });

  constructor(private readonly job: SoundFollowingJob) {
    // The arrival may fail with nothing waiting for it
    this.arrival.catch(() => undefined);
  }

  /**
   * Starts following the file the sound arrives in. A second file (the fetch started over) ends the
   * following: what was read of the first is of no use.
   */
  follow(sound: ArrivingSound): void {
    if (this.following !== null) {
      this.stopper.abort();
      return;
    }
    this.following = this.followQuietly(sound);
  }

  /** Notes how much of the sound is coming, for telling how far the following is. */
  noteFetchProgress(progress: DownloadProgress): void {
    this.totalBytes = progress.totalBytes;
  }

  /** Lets the following read the sound to its end, now that it has arrived in full; returns what it did. */
  async finish(): Promise<FollowingOutcome> {
    this.tellArrived();
    const outcome = (await this.following) ?? NOTHING_DONE;
    return this.stopper.signal.aborted ? NOTHING_DONE : outcome;
  }

  /** Stops the following (the sound won't arrive in full) and waits until it has stopped. */
  async stop(): Promise<void> {
    this.stopper.abort();
    this.tellNotArriving(new Error("The sound didn't arrive in full."));
    await this.following;
  }

  /** Follows the sound; whatever goes wrong ends the following without failing the download. */
  private async followQuietly(sound: ArrivingSound): Promise<FollowingOutcome> {
    const signal = AbortSignal.any([this.job.signal, this.stopper.signal]);
    try {
      return await this.followSound(sound, signal);
    } catch (error) {
      if (!signal.aborted) {
        console.warn(
          "The sound couldn't be worked on as it arrived; it is once it is complete.",
          error,
        );
      }
      return NOTHING_DONE;
    }
  }

  private async followSound(sound: ArrivingSound, signal: AbortSignal): Promise<FollowingOutcome> {
    const file: GrowingFile = { filePath: sound.filePath, completion: this.arrival };
    const step: FfmpegStep = { ffmpegPath: this.job.ffmpegPath, signal };
    const target = await this.job.prepareTarget(sound.publishedAt);
    const facts = await probeArrivingSound(file, step);
    if (facts === null) {
      return NOTHING_DONE;
    }
    if (this.job.settings.isLoudnessEvened) {
      // The measuring takes the first half of the progress; writing the file afterwards the second
      const loudness = await measureLoudness({ stream: this.readSound(file, signal, 0.5) }, step);
      return loudness === null ? NOTHING_DONE : { kind: "measured", loudness };
    }
    const plan = planSoundWritingBySettings(
      { isMp3: facts.codecName === "mp3", facts, loudness: null },
      this.job.settings,
    );
    await writeMp3File(
      { stream: this.readSound(file, signal, 1) },
      toMp3FileContents(target, plan.encoding),
      step,
    );
    return { kind: "written" };
  }

  /** Reads the arriving sound, telling how far that is as a share of the whole writing's progress. */
  private readSound(file: GrowingFile, signal: AbortSignal, progressShare: number): Readable {
    return readGrowingFile(file, {
      signal,
      onBytesRead: (readBytes) => {
        if (this.totalBytes !== null && this.totalBytes > 0) {
          const readFraction = Math.min(1, readBytes / this.totalBytes);
          this.job.reportConversionProgress(readFraction * progressShare);
        }
      },
    });
  }
}

/**
 * Tells what the arriving sound is, from its start; null where ffmpeg can't tell from that (the sound then
 * can't be read before it is complete, e.g. an M4A file whose index comes at its end).
 */
async function probeArrivingSound(file: GrowingFile, step: FfmpegStep): Promise<SoundFacts | null> {
  for (const startBytes of PROBED_START_BYTES) {
    const heldBytes = await waitForGrowingFileSize(file, startBytes, step.signal);
    const start = await readFileStart(file.filePath, startBytes);
    const facts = readSoundFacts(await readSoundReport({ stream: Readable.from(start) }, step));
    if (facts.codecName !== null) {
      return facts;
    }
    if (heldBytes < startBytes) {
      // The whole sound was shown: there is no more to show
      return null;
    }
  }
  return null;
}
