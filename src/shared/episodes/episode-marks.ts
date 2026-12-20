import type { Channel } from "@shared/channels/channel";
import type { EpisodeMark } from "@shared/episodes/channel-episode";
import type { RememberedState } from "@shared/episodes/remembered-episode";

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns true while an episode that came out at the given time is worth hearing on its channel: within
 * the channel's relevance days, or, for a channel set to Always, out after the channel was added. An
 * episode whose time is not known is not.
 */
export function isWithinRelevance(
  episodeDate: string | null,
  channel: Pick<Channel, "relevanceDays" | "addedAt">,
  now: Date,
): boolean {
  if (episodeDate === null) {
    return false;
  }
  const episodeTime = Date.parse(episodeDate);
  if (Number.isNaN(episodeTime)) {
    return false;
  }
  if (channel.relevanceDays === null) {
    return episodeTime > Date.parse(channel.addedAt);
  }
  return now.getTime() - episodeTime <= channel.relevanceDays * MILLISECONDS_PER_DAY;
}

/**
 * Returns how an episode stands on its channel: downloaded or hidden when the user did that (for good),
 * new while it is worth hearing, and older otherwise.
 */
export function markEpisode(
  rememberedState: RememberedState | null,
  episodeDate: string | null,
  channel: Pick<Channel, "relevanceDays" | "addedAt">,
  now: Date,
): EpisodeMark {
  if (rememberedState !== null) {
    return rememberedState;
  }
  return isWithinRelevance(episodeDate, channel, now) ? "new" : "older";
}
