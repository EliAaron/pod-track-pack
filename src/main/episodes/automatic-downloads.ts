import type { Download } from "@shared/downloads/download";
import type { EpisodeRef } from "@shared/episodes/channel-episode";
import type { ChannelStore } from "../stores/channel-store";
import type { EpisodeActions } from "./episode-actions";
import type { EpisodeCatalog } from "./episode-catalog";

/** What automatic downloading works with. */
interface AutomaticDownloadDependencies {
  channelStore: ChannelStore;
  episodeCatalog: EpisodeCatalog;
  episodeActions: EpisodeActions;
  /** Returns the downloads of this run of the app. */
  getDownloads: () => readonly Download[];
}

/**
 * Downloads the new episodes of the channels that are set to be downloaded automatically. An episode
 * already asked for in this run of the app is left alone, so one whose download failed is not tried
 * again at every check (it stays new, and has its Try again on the Downloads screen).
 */
export function downloadNewEpisodesAutomatically(
  dependencies: AutomaticDownloadDependencies,
): void {
  const { channelStore, episodeCatalog, episodeActions, getDownloads } = dependencies;
  const askedEpisodes = new Set(
    getDownloads().flatMap((download) =>
      download.form === "sound" && download.channelId !== null
        ? [createRefKey(download.channelId, download.episodeKey)]
        : [],
    ),
  );
  const newEpisodes: EpisodeRef[] = channelStore
    .getChannels()
    .filter((channel) => channel.isDownloadedAutomatically)
    .flatMap((channel) =>
      episodeCatalog
        .getRows(channel.id)
        .filter((row) => row.episode.mark === "new")
        .map((row) => ({ channelId: channel.id, episodeKey: row.episode.key })),
    )
    .filter((ref) => !askedEpisodes.has(createRefKey(ref.channelId, ref.episodeKey)));
  if (newEpisodes.length > 0) {
    episodeActions.download(newEpisodes);
  }
}

/** One text that is the same for the same episode of the same channel. */
function createRefKey(channelId: string, episodeKey: string): string {
  return `${channelId}\n${episodeKey}`;
}
