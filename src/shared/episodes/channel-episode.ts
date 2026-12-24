/** How an episode stands on its channel's page. */
export const EPISODE_MARKS = ["new", "downloaded", "hidden", "older"] as const;

/**
 * How an episode stands: new (worth hearing and not handled yet), downloaded, hidden, or older (out of
 * the channel's relevance, or from before an "Always" channel was added).
 */
export type EpisodeMark = (typeof EPISODE_MARKS)[number];

/** An episode of a channel as the pages show it: one row, whichever of the channel's sources have it. */
export interface ChannelEpisode {
  /** The key of its entry on the first source that has it (see `createEpisodeKey`). */
  key: string;
  channelId: string;
  title: string;
  /** Its page on the first of its sources that gives one; null when none does. */
  pageUrl: string | null;
  /** When it came out (ISO time); null when not known. */
  publishedAt: string | null;
  /** True when the time is known only roughly (e.g. "3 weeks ago"). */
  isPublishedAtApproximate: boolean;
  /** Null when its source states no length ("length unknown"). */
  lengthSeconds: number | null;
  /** The size its MP3 file is expected to have; null when it can't be estimated. */
  estimatedSizeBytes: number | null;
  mark: EpisodeMark;
  /** Every source of the channel that has it, in the channel's order; it is taken from the first. */
  sourceIds: string[];
}

/** Names one episode of one channel, for a request about it. */
export interface EpisodeRef {
  channelId: string;
  episodeKey: string;
}
