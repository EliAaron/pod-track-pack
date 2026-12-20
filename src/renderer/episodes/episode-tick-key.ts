import type { ChannelEpisode } from "@shared/episodes/channel-episode";

/**
 * Returns the key by which a list of several channels' episodes ticks one of them: an episode's own key
 * may be on two channels (e.g. two channels made from one show by their title filters).
 */
export function createEpisodeTickKey(episode: Pick<ChannelEpisode, "channelId" | "key">): string {
  return `${episode.channelId}\n${episode.key}`;
}
