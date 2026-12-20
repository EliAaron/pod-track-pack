import { PlainFailure } from "../../failures/plain-failure";
import type { DownloadProgress } from "../../network/web-requests";
import type { FetchedSound, SoundFetchRequest, VideoFetchRequest } from "../source-kind";
import { parseJsonText } from "./json-fields";
import { createVideoPageLink, createVideoPageRequestLink } from "./youtube-links";
import { readVideoFacts, type VideoFacts } from "./youtube-video-facts";
import {
  createSoundFetchArguments,
  createVideoDescriptionArguments,
  createVideoFetchArguments,
} from "./yt-dlp-arguments";
import { FetchOutputReader, type FetchedFile } from "./yt-dlp-fetch-output";
import {
  done,
  failed,
  failedToRead,
  runWithRecovery,
  type RunSubject,
} from "./yt-dlp-run-recovery";
import type { YtDlpRunner } from "./yt-dlp-runner";

const UNFINISHED_BROADCAST_REASON = "This broadcast hasn't ended yet.";

/** Describes and fetches single YouTube videos through yt-dlp. */
export class YoutubeVideos {
  constructor(private readonly runner: YtDlpRunner) {}

  /** Describes one video. Fails plainly for a broadcast that is not ready to be heard. */
  async describe(videoId: string, signal: AbortSignal): Promise<VideoFacts> {
    const facts = await runWithRecovery(
      async () => {
        const run = await this.runner.run({
          runArguments: createVideoDescriptionArguments(createVideoPageLink(videoId)),
          signal,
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

  /** Fetches a video's sound as YouTube has it, into a file in the request's folder. */
  async fetchSound(request: SoundFetchRequest): Promise<FetchedSound> {
    const videoId = request.episode.id;
    const fetchedFile = await this.fetchFile(
      videoId,
      createSoundFetchArguments(createVideoPageLink(videoId), request.targetFolderPath),
      request,
    );
    return { filePath: fetchedFile.filePath, isMp3: false, publishedAt: fetchedFile.publishedAt };
  }

  /** Fetches a video at the height the request's quality names, as an MP4 file in the request's folder. */
  async fetchVideo(request: VideoFetchRequest): Promise<{ filePath: string }> {
    const heightPixels = Number(request.qualityId);
    if (!Number.isInteger(heightPixels) || heightPixels <= 0) {
      throw new PlainFailure("This video quality is not one of the video's.");
    }
    const videoId = request.episode.id;
    const fetchedFile = await this.fetchFile(
      videoId,
      createVideoFetchArguments(
        createVideoPageLink(videoId),
        heightPixels,
        request.targetFolderPath,
        await this.runner.getFfmpegPath(request.signal),
      ),
      request,
    );
    return { filePath: fetchedFile.filePath };
  }

  /** Runs a fetch, passing on how far it is, and returns the file it ended with. */
  private fetchFile(
    videoId: string,
    fetchArguments: readonly string[],
    request: { onProgress: (progress: DownloadProgress) => void; signal: AbortSignal },
  ): Promise<FetchedFile> {
    return runWithRecovery(
      async () => {
        const outputReader = new FetchOutputReader();
        const run = await this.runner.run({
          runArguments: fetchArguments,
          signal: request.signal,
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

function toRunSubject(videoId: string): RunSubject {
  return { noun: "video", requestedAddress: createVideoPageRequestLink(videoId) };
}
