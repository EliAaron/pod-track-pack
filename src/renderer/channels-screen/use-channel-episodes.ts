import { useEffect, useState } from "react";
import type { ChannelEpisodesPage, EpisodeMarkFilter } from "@shared/episodes/episodes-ipc";
import {
  getChannelEpisodes,
  loadOlderEpisodes,
  subscribeToEpisodeListChanges,
} from "@/platform/episodes";

/** How many more episodes each step of scrolling down brings into the list. */
const LIST_STEP_EPISODES = 200;

/** A channel's list of episodes as its page shows it, with ways to go further down it. */
interface ChannelEpisodesList {
  /** The part of the list read so far, with the list's counts; null until the first answer. */
  page: ChannelEpisodesPage | null;
  /** True while the channel's sources are asked for earlier episodes. */
  isLoadingOlder: boolean;
  /** Reads further down the list; once it is read to its end, `isScrollingDown` asks for earlier ones. */
  showMore: (isScrollingDown: boolean) => void;
  /** Asks the channel's sources for episodes earlier than the listed ones. */
  loadOlder: () => void;
}

/**
 * Reads a channel's list of episodes, newest first, a step at a time as it is scrolled, and again
 * whenever the lists change (a check answered, an episode was downloaded or hidden).
 */
export function useChannelEpisodes(
  channelId: string,
  markFilter: EpisodeMarkFilter,
): ChannelEpisodesList {
  const [limit, setLimit] = useState(LIST_STEP_EPISODES);
  const page = useChannelEpisodesPage(channelId, markFilter, limit);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);

  const loadOlder = () => {
    if (isLoadingOlder || !page?.canLoadOlder) {
      return;
    }
    setIsLoadingOlder(true);
    loadOlderEpisodes(channelId)
      .catch((error: unknown) => console.error("Could not load earlier episodes.", error))
      .finally(() => setIsLoadingOlder(false));
  };
  const showMore = (isScrollingDown: boolean) => {
    if (!page) {
      return;
    }
    const isReadToItsEnd = page.episodes.length >= page.totalCount;
    if (!isReadToItsEnd && page.episodes.length === limit) {
      setLimit(limit + LIST_STEP_EPISODES);
    } else if (isReadToItsEnd && isScrollingDown) {
      loadOlder();
    }
  };
  return { page, isLoadingOlder, showMore, loadOlder };
}

/** Reads the list's first `limit` episodes, and again whenever the lists change. */
function useChannelEpisodesPage(
  channelId: string,
  markFilter: EpisodeMarkFilter,
  limit: number,
): ChannelEpisodesPage | null {
  const [page, setPage] = useState<ChannelEpisodesPage | null>(null);
  useEffect(() => {
    let isCurrent = true;
    let latestRequestNumber = 0;
    const read = () => {
      const requestNumber = ++latestRequestNumber;
      getChannelEpisodes({ channelId, markFilter, limit })
        .then((readPage) => {
          // An answer that a later request has overtaken is dropped
          if (isCurrent && requestNumber === latestRequestNumber) {
            setPage(readPage);
          }
        })
        .catch((error: unknown) => console.error("Could not read the channel's episodes.", error));
    };
    read();
    const unsubscribe = subscribeToEpisodeListChanges(read);
    return () => {
      isCurrent = false;
      unsubscribe();
    };
  }, [channelId, markFilter, limit]);
  return page;
}
