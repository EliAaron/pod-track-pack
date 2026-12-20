import type { ChannelEpisode, EpisodeMark, EpisodeRef } from "@shared/episodes/channel-episode";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { Unsubscribe } from "@shared/ipc/subscription";

/** IPC channel names of the episodes feature. */
export const EPISODES_CHANNELS = {
  requestWhatsNew: "episodes:request-whats-new",
  whatsNewChanged: "episodes:whats-new-changed",
  listsChanged: "episodes:lists-changed",
  checkNow: "episodes:check-now",
  checkChannel: "episodes:check-channel",
  getChannelEpisodes: "episodes:get-channel-episodes",
  getSourceEpisodes: "episodes:get-source-episodes",
  loadOlderEpisodes: "episodes:load-older-episodes",
  downloadEpisodes: "episodes:download-episodes",
  hideEpisodes: "episodes:hide-episodes",
  unhideEpisodes: "episodes:unhide-episodes",
} as const;

/** A source that couldn't be reached at the last check. */
export interface SourceFailure {
  channelId: string;
  channelName: string;
  sourceId: string;
  sourceName: string;
  /** Why, in plain words. */
  reason: string;
}

/** One channel's new episodes, newest first. */
export interface WhatsNewGroup {
  channelId: string;
  episodes: ChannelEpisode[];
}

/** What the What's new screen shows. */
export interface WhatsNewStatus {
  /** True while sources are being asked. */
  isChecking: boolean;
  /** When a source last answered (ISO time); null when none ever did. */
  lastCheckedAt: string | null;
  /** The channels that have new episodes, in the channels' order. */
  groups: WhatsNewGroup[];
  failures: SourceFailure[];
}

/** Which episodes of a channel a list shows: all, or those with one mark. */
export type EpisodeMarkFilter = EpisodeMark | "all";

/** A request for a channel's episodes. */
export interface ChannelEpisodesQuery {
  channelId: string;
  markFilter: EpisodeMarkFilter;
  /** How many to return at most, from the newest. */
  limit: number;
}

/** A channel's episodes, as far as asked for. */
export interface ChannelEpisodesPage {
  /** Newest first. */
  episodes: ChannelEpisode[];
  /** How many episodes the list has in all with this mark filter. */
  totalCount: number;
  /** How many episodes the channel has with each mark filter. */
  countsByMarkFilter: Record<EpisodeMarkFilter, number>;
  /** True when a source has older episodes than the listed ones, to be asked for. */
  canLoadOlder: boolean;
}

/** API of the episodes feature, exposed to the renderer by the preload script. */
export interface EpisodesApi {
  /** Calls the listener with what is new, and again after every change. */
  subscribeToWhatsNew(listener: (status: WhatsNewStatus) => void): Unsubscribe;

  /** Calls the listener whenever the channels' lists of episodes may have changed. */
  subscribeToListChanges(listener: () => void): Unsubscribe;

  /** Asks every source for its latest episodes; settles when all have answered or failed. */
  checkNow(): Promise<void>;

  /** Asks one channel's sources for their latest episodes. */
  checkChannel(channelId: string): Promise<void>;

  /** Returns a channel's episodes that pass its filters, newest first. */
  getChannelEpisodes(query: ChannelEpisodesQuery): Promise<ChannelEpisodesPage>;

  /** Returns what a source last listed, latest first and unfiltered, for trying filters on. */
  getSourceEpisodes(sourceId: string, limit: number): Promise<ListedEpisode[]>;

  /** Asks a channel's sources for episodes older than the listed ones. */
  loadOlderEpisodes(channelId: string): Promise<void>;

  /** Queues episodes for downloading as tagged MP3 files. */
  downloadEpisodes(episodes: EpisodeRef[]): Promise<void>;

  /** Hides episodes for good: they never come back as new. */
  hideEpisodes(episodes: EpisodeRef[]): Promise<void>;

  /** Brings hidden episodes back. */
  unhideEpisodes(episodes: EpisodeRef[]): Promise<void>;
}
