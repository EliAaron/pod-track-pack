import { extname } from "node:path";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { VideoQuality } from "@shared/single-link/linked-item";
import type { SourceKindId } from "@shared/sources/source-kinds";
import { PlainFailure } from "../failures/plain-failure";
import type { SourceKind } from "../sources/source-kind";
import type { DownloadTask, DownloadTaskContext } from "./download-task";
import { placeOwnFile } from "./own-file-placement";

/** The extension a video file gets when the fetched file has none. */
const DEFAULT_VIDEO_EXTENSION = ".mp4";

/** Everything needed to save one video as a video file. */
export interface VideoDownloadRequest {
  /** The video's key (see `createEpisodeKey`). */
  episodeKey: string;
  /** The kind of source the video is fetched through. */
  kindId: SourceKindId;
  /** The video as that source describes it. */
  episode: ListedEpisode;
  /** The quality it is saved in: one of those the video is offered in. */
  quality: Pick<VideoQuality, "id" | "label">;
}

/** What saving a video works with. */
export interface VideoDownloadDependencies {
  /** The kinds of source, of which the request's one fetches the video. */
  sourceKinds: { get(kindId: SourceKindId): Pick<SourceKind, "fetchVideo"> };
  /** The folder video files are saved in. */
  getVideosFolderPath: () => string;
}

/**
 * Creates the download of one video as a video file: fetched through its kind of source in the chosen
 * quality (its picture and sound joined, where they come apart), and put in the videos folder under its
 * title.
 */
export function createVideoDownloadTask(
  request: VideoDownloadRequest,
  dependencies: VideoDownloadDependencies,
): DownloadTask {
  return {
    form: "video",
    subject: {
      episodeKey: request.episodeKey,
      channelId: null,
      title: request.episode.title,
      pageUrl: request.episode.pageUrl,
      albumName: "",
      chosenLibraryIds: null,
      qualityLabel: request.quality.label,
      estimatedSizeBytes: null,
    },
    run: (context) => downloadVideo(request, dependencies, context),
  };
}

/** Shows the joining of the video's picture and sound as its second step, and how far it is. */
function reportJoining(context: DownloadTaskContext, joinedFraction: number | null): void {
  if (joinedFraction === null) {
    context.reportConverting();
  } else {
    context.reportConversionProgress(joinedFraction);
  }
}

/** Fetches the video file and puts it in the videos folder; returns its path there. */
async function downloadVideo(
  request: VideoDownloadRequest,
  dependencies: VideoDownloadDependencies,
  context: DownloadTaskContext,
): Promise<string> {
  const kind = dependencies.sourceKinds.get(request.kindId);
  if (!kind.fetchVideo) {
    throw new PlainFailure("This source has no video to save.");
  }
  const fetchedVideo = await kind.fetchVideo({
    episode: request.episode,
    qualityId: request.quality.id,
    targetFolderPath: context.temporaryFolderPath,
    onProgress: context.reportFetchProgress,
    onJoining: (joinedFraction) => reportJoining(context, joinedFraction),
    signal: context.signal,
  });
  return placeOwnFile(fetchedVideo.filePath, {
    folderPath: dependencies.getVideosFolderPath(),
    title: request.episode.title,
    extension: extname(fetchedVideo.filePath) || DEFAULT_VIDEO_EXTENSION,
    noun: "video",
    fallbackName: "Video",
  });
}
