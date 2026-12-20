import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { VideoQuality } from "@shared/single-link/linked-item";
import type { SourceKindId } from "@shared/sources/source-kinds";
import { PlainFailure } from "../failures/plain-failure";
import type { SourceKind } from "../sources/source-kind";
import type { DownloadTask, DownloadTaskContext } from "./download-task";
import { placeVideoFile } from "./video-file-placement";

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
 * quality, and put in the videos folder under its title. It is not sent to the player.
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
      albumName: "",
      videoQualityLabel: request.quality.label,
    },
    run: (context) => downloadVideo(request, dependencies, context),
  };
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
    signal: context.signal,
  });
  context.reportConverting();
  return placeVideoFile(
    fetchedVideo.filePath,
    dependencies.getVideosFolderPath(),
    request.episode.title,
  );
}
