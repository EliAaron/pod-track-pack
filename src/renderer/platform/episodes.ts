import type { EpisodeRef } from "@shared/episodes/channel-episode";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type {
  ChannelEpisodesPage,
  ChannelEpisodesQuery,
  WhatsNewStatus,
} from "@shared/episodes/episodes-ipc";
import type { Unsubscribe } from "@shared/ipc/subscription";
import { getPreloadApi } from "./preload-api-access";

/** Calls the listener with what is new, and again after every change. */
export function subscribeToWhatsNew(listener: (status: WhatsNewStatus) => void): Unsubscribe {
  return getPreloadApi().episodes.subscribeToWhatsNew(listener);
}

/** Calls the listener whenever the channels' lists of episodes may have changed. */
export function subscribeToEpisodeListChanges(listener: () => void): Unsubscribe {
  return getPreloadApi().episodes.subscribeToListChanges(listener);
}

/** Asks every source for its latest episodes; settles when all have answered or failed. */
export function checkAllSources(): Promise<void> {
  return getPreloadApi().episodes.checkNow();
}

/** Asks one channel's sources for their latest episodes. */
export function checkChannelSources(channelId: string): Promise<void> {
  return getPreloadApi().episodes.checkChannel(channelId);
}

/** Returns a channel's episodes that pass its filters, newest first. */
export function getChannelEpisodes(query: ChannelEpisodesQuery): Promise<ChannelEpisodesPage> {
  return getPreloadApi().episodes.getChannelEpisodes(query);
}

/** Returns what a source last listed, latest first and unfiltered. */
export function getSourceEpisodes(sourceId: string, limit: number): Promise<ListedEpisode[]> {
  return getPreloadApi().episodes.getSourceEpisodes(sourceId, limit);
}

/** Asks a channel's sources for episodes older than the listed ones. */
export function loadOlderEpisodes(channelId: string): Promise<void> {
  return getPreloadApi().episodes.loadOlderEpisodes(channelId);
}

/** Queues episodes for downloading as tagged MP3 files. */
export function downloadEpisodes(episodes: EpisodeRef[]): Promise<void> {
  return getPreloadApi().episodes.downloadEpisodes(episodes);
}

/** Hides episodes for good: they never come back as new. */
export function hideEpisodes(episodes: EpisodeRef[]): Promise<void> {
  return getPreloadApi().episodes.hideEpisodes(episodes);
}

/** Brings hidden episodes back. */
export function unhideEpisodes(episodes: EpisodeRef[]): Promise<void> {
  return getPreloadApi().episodes.unhideEpisodes(episodes);
}
