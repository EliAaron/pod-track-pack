import { isDownloadActive, type Download, type DownloadsStatus } from "@shared/downloads/download";
import type { EpisodeRef } from "@shared/episodes/channel-episode";
import { subscribeToDownloadsStatus } from "@/platform/downloads";
import { createFollowedStatus } from "@/state/followed-status";

const downloadsStatus = createFollowedStatus<DownloadsStatus>(subscribeToDownloadsStatus, {
  downloads: [],
});

/** Returns every download of this run of the app, in the order they were asked for. */
export function useDownloads(): Download[] {
  return downloadsStatus.useStatus((status) => status.downloads);
}

/**
 * Returns the latest sound download of an episode of a channel, which a list of episodes shows beside
 * the episode; undefined when it was not asked for in this run of the app.
 */
export function useEpisodeSoundDownload({
  channelId,
  episodeKey,
}: EpisodeRef): Download | undefined {
  return downloadsStatus.useStatus((status) =>
    status.downloads.findLast(
      (download) =>
        download.form === "sound" &&
        download.episodeKey === episodeKey &&
        download.channelId === channelId,
    ),
  );
}

/** How the downloads stand as a whole. */
export interface DownloadsSummary {
  activeCount: number;
  failedCount: number;
  /**
   * How far the active downloads are together, each in what it is doing now, fetching or converting
   * (0 to 1); null when there are none.
   */
  activeFraction: number | null;
}

/**
 * How far an active download is in what it is doing now. Converting whose progress is not known counts
 * as done: it is short when the sound is kept as it is.
 */
function getCurrentStepFraction(download: Download): number {
  return download.state === "converting"
    ? (download.convertedFraction ?? 1)
    : (download.fetchedFraction ?? 0);
}

/** Sums the downloads up for the strip along the window's bottom. */
export function summarizeDownloads(downloads: readonly Download[]): DownloadsSummary {
  const activeDownloads = downloads.filter(isDownloadActive);
  const progressSum = activeDownloads.reduce(
    (sum, download) => sum + getCurrentStepFraction(download),
    0,
  );
  return {
    activeCount: activeDownloads.length,
    failedCount: downloads.filter((download) => download.state === "failed").length,
    activeFraction: activeDownloads.length === 0 ? null : progressSum / activeDownloads.length,
  };
}
