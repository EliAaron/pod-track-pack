import {
  isDownloadActive,
  type Download,
  type DownloadForm,
  type DownloadsStatus,
} from "@shared/downloads/download";
import type { EpisodeRef } from "@shared/episodes/channel-episode";
import { subscribeToDownloadsStatus } from "@/platform/downloads";
import { createFollowedStatus } from "@/state/followed-status";

const downloadsStatus = createFollowedStatus<DownloadsStatus>(subscribeToDownloadsStatus, {
  downloads: [],
  batchDoneFraction: null,
});

/** Returns every download of this run of the app, in the order they were asked for. */
export function useDownloads(): Download[] {
  return downloadsStatus.useStatus((status) => status.downloads);
}

/**
 * Returns how far the downloads asked for together are (0 to 1), only growing as they go on; null while
 * none is waiting or running.
 */
export function useBatchDoneFraction(): number | null {
  return downloadsStatus.useStatus((status) => status.batchDoneFraction);
}

/** Which downloads are meant: what they make, of which episode, asked from which channel. */
interface DownloadSubject {
  form: DownloadForm;
  episodeKey: string;
  /** Null for downloads asked for by a single link. */
  channelId: string | null;
}

/**
 * Returns the latest download of an episode, of what it makes and where it was asked from; undefined
 * when none was asked for in this run of the app.
 */
export function useLatestDownload({
  form,
  episodeKey,
  channelId,
}: DownloadSubject): Download | undefined {
  return downloadsStatus.useStatus((status) =>
    status.downloads.findLast(
      (download) =>
        download.form === form &&
        download.episodeKey === episodeKey &&
        download.channelId === channelId,
    ),
  );
}

/**
 * Returns the latest sound download of an episode of a channel, which a list of episodes shows beside
 * the episode; undefined when it was not asked for in this run of the app.
 */
export function useEpisodeSoundDownload(episodeRef: EpisodeRef): Download | undefined {
  return useLatestDownload({ form: "sound", ...episodeRef });
}

/** How the downloads stand as a whole. */
export interface DownloadsSummary {
  /** How many are waiting or running. */
  activeCount: number;
  failedCount: number;
}

/** Counts the downloads up by how they stand. */
export function summarizeDownloads(downloads: readonly Download[]): DownloadsSummary {
  return {
    activeCount: downloads.filter(isDownloadActive).length,
    failedCount: downloads.filter((download) => download.state === "failed").length,
  };
}
