import { EPISODE_MARKS } from "@shared/episodes/channel-episode";
import type {
  ChannelEpisodesPage,
  ChannelEpisodesQuery,
  EpisodeMarkFilter,
} from "@shared/episodes/episodes-ipc";
import type { ChannelStore } from "../stores/channel-store";
import type { EpisodeCatalog } from "./episode-catalog";
import type { SourceListStore } from "../stores/source-list-store";

/** What a channel's page of episodes is read from. */
interface ChannelEpisodePagesDependencies {
  channelStore: ChannelStore;
  episodeCatalog: EpisodeCatalog;
  sourceListStore: SourceListStore;
}

/** Returns the part of a channel's list of episodes that a page asked for, with the list's counts. */
export function readChannelEpisodesPage(
  query: ChannelEpisodesQuery,
  { channelStore, episodeCatalog, sourceListStore }: ChannelEpisodePagesDependencies,
): ChannelEpisodesPage {
  const episodes = episodeCatalog.getRows(query.channelId).map((row) => row.episode);
  const countsByMarkFilter: Record<EpisodeMarkFilter, number> = {
    all: episodes.length,
    new: 0,
    downloaded: 0,
    hidden: 0,
    older: 0,
  };
  for (const episode of episodes) {
    countsByMarkFilter[episode.mark] += 1;
  }
  const shownEpisodes =
    query.markFilter === "all"
      ? episodes
      : episodes.filter((episode) => episode.mark === query.markFilter);
  const sources = channelStore.findChannel(query.channelId)?.sources ?? [];
  return {
    episodes: shownEpisodes.slice(0, query.limit),
    totalCount: shownEpisodes.length,
    countsByMarkFilter,
    canLoadOlder: sources.some((source) => sourceListStore.getList(source.id)?.hasOlder ?? false),
  };
}

/** Every value a mark filter can have. */
export const EPISODE_MARK_FILTERS = ["all", ...EPISODE_MARKS] as const;
