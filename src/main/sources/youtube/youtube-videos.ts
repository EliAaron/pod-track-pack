import { FileGrowthWatcher } from "../../files/file-growth-watcher";
import { PlainFailure } from "../../failures/plain-failure";
import { NETWORK_FILTER_BLOCK_REASON } from "../../network/network-filter-block";
import { fetchWebText } from "../../network/web-requests";
import type { FetchedSound, SoundFetchRequest, VideoFetchRequest } from "../source-kind";
import { parseJsonText } from "./json-fields";
import { createVideoPageLink } from "./youtube-links";
import { readVideoFacts, type VideoFacts } from "./youtube-video-facts";
import { readVisitorData } from "./youtube-visitor-data";
import {
  createFetchedPageArguments,
  createSoundFetchArguments,
  createVideoDescriptionArguments,
  createVideoFetchArguments,
} from "./yt-dlp-arguments";
import { FetchOutputReader, type FetchedFile, type JoiningFiles } from "./yt-dlp-fetch-output";
import {
  done,
  failed,
  failedToRead,
  runWithRecovery,
  type RunAttempt,
  type RunSubject,
} from "./yt-dlp-run-recovery";
import type { YtDlpRunner } from "./yt-dlp-runner";

const UNFINISHED_BROADCAST_REASON = "This broadcast hasn't ended yet.";

/**
 * Describes and fetches single YouTube videos through yt-dlp. Each video's page is fetched by the app
 * first, as a browser does, so a video the network filter blocks fails plainly, and yt-dlp gets the visitor
 * token YouTube wants.
 */
export class YoutubeVideos {
  constructor(private readonly runner: YtDlpRunner) {}

  /** Describes one video. Fails plainly for a broadcast that is not ready to be heard. */
  async describe(videoId: string, signal: AbortSignal): Promise<VideoFacts> {
    const visitorData = await fetchVideoVisitorData(videoId, signal);
    const facts = await runWithRecovery(
      async (attempt) => {
        const run = await this.runner.run({
          runArguments: [
            ...createPageArguments(visitorData, attempt),
            ...createVideoDescriptionArguments(createVideoPageLink(videoId)),
          ],
          signal,
          isSignedIn: attempt.isSignedIn,
        });
        if (run.exitCode !== 0) {
          return failed(run);
        }
        const videoFacts = readVideoFacts(parseJsonText(run.standardOutput));
        return videoFacts === null ? failedToRead() : done(videoFacts);
      },
      toRunSubject(videoId),
      this.runner,
      signal,
    );
    if (facts.isUnfinishedBroadcast) {
      throw new PlainFailure(UNFINISHED_BROADCAST_REASON);
    }
    return facts;
  }

  /**
   * Fetches a video's sound as YouTube has it (its best, or the stream the request names), into a file in
   * the request's folder, telling which file it arrives in.
   */
  async fetchSound(request: SoundFetchRequest): Promise<FetchedSound> {
    const videoId = request.episode.id;
    const keptFormat =
      request.audioFormatId === undefined
        ? null
        : {
            formatId: request.audioFormatId,
            ffmpegPath: await this.runner.getFfmpegPath(request.signal),
          };
    const fetchedFile = await this.fetchFile(
      videoId,
      createSoundFetchArguments(createVideoPageLink(videoId), request.targetFolderPath, keptFormat),
      request,
    );
    return { filePath: fetchedFile.filePath, isMp3: false, publishedAt: fetchedFile.publishedAt };
  }

  /**
   * Fetches a video at the height the request's quality names, as an MP4 file in the request's folder;
   * where its picture and sound come apart, tells how far their joining is by how the joined file grows.
   */
  async fetchVideo(request: VideoFetchRequest): Promise<{ filePath: string }> {
    const heightPixels = Number(request.qualityId);
    if (!Number.isInteger(heightPixels) || heightPixels <= 0) {
      throw new PlainFailure("This video quality is not one of the video's.");
    }
    const videoId = request.episode.id;
    const joiningWatcher = new FileGrowthWatcher();
    const onJoining = (joining: JoiningFiles) => {
      request.onJoining?.(null);
      joiningWatcher.start(joining.unfinishedFilePath, joining.fetchedBytes, (fraction) =>
        request.onJoining?.(fraction),
      );
    };
    try {
      const fetchedFile = await this.fetchFile(
        videoId,
        createVideoFetchArguments(
          createVideoPageLink(videoId),
          heightPixels,
          request.targetFolderPath,
          await this.runner.getFfmpegPath(request.signal),
        ),
        { ...request, onJoining },
      );
      return { filePath: fetchedFile.filePath };
    } finally {
      joiningWatcher.stop();
    }
  }

  /** Runs a fetch, passing on how far it is, and returns the file it ended with. */
  private async fetchFile(
    videoId: string,
    fetchArguments: readonly string[],
    request: Pick<SoundFetchRequest, "onProgress" | "onArriving" | "signal"> & {
      onJoining?: (joining: JoiningFiles) => void;
    },
  ): Promise<FetchedFile> {
    const visitorData = await fetchVideoVisitorData(videoId, request.signal);
    return runWithRecovery(
      async (attempt) => {
        const outputReader = new FetchOutputReader({
          onArriving: request.onArriving,
          onJoining: request.onJoining,
        });
        const run = await this.runner.run({
          runArguments: [...createPageArguments(visitorData, attempt), ...fetchArguments],
          signal: request.signal,
          isSignedIn: attempt.isSignedIn,
          isStandardOutputKept: false,
          onStandardOutputLine: (line) => {
            const progress = outputReader.readLine(line);
            if (progress !== null) {
              request.onProgress(progress);
            }
          },
        });
        if (run.exitCode !== 0) {
          return failed(run);
        }
        const fetchedFile = outputReader.getFetchedFile();
        if (fetchedFile === null) {
          // yt-dlp was told to leave a running broadcast alone, and ends well without a file for one
          throw new PlainFailure(UNFINISHED_BROADCAST_REASON);
        }
        return done(fetchedFile);
      },
      toRunSubject(videoId),
      this.runner,
      request.signal,
    );
  }
}

/**
 * Fetches a video's page and returns the visitor token it carries (see `createFetchedPageArguments`);
 * null when it carries none. Fails plainly when the network filter blocks the page.
 */
async function fetchVideoVisitorData(videoId: string, signal: AbortSignal): Promise<string | null> {
  try {
    const page = await fetchWebText(createVideoPageLink(videoId), { signal });
    return readVisitorData(page.text);
  } catch (error) {
    if (error instanceof PlainFailure && error.message === NETWORK_FILTER_BLOCK_REASON) {
      throw new PlainFailure("The network filter blocked this video.", { cause: error });
    }
    throw error;
  }
}

/**
 * Returns what tells yt-dlp to use the page the app fetched (see `createFetchedPageArguments`); none
 * where the page carried no visitor token, so yt-dlp asks for the page itself.
 */
function createPageArguments(visitorData: string | null, attempt: RunAttempt): string[] {
  return visitorData === null ? [] : createFetchedPageArguments(visitorData, attempt.isSignedIn);
}

function toRunSubject(videoId: string): RunSubject {
  return { noun: "video", requestedAddress: createVideoPageLink(videoId) };
}
