import { isStoppedOnRequest } from "../../failures/plain-failure";
import { fetchWebText } from "../../network/web-requests";
import { readLatestVideosFeed } from "./youtube-episode-dates";
import type { YoutubeList } from "./youtube-places";

/**
 * Asks YouTube's own feeds for the exact times of the lists' first videos (of a channel's tab: its
 * newest).
 *
 * @returns The times (ISO time) by video id. The feeds are an extra: one that can't be had gives no
 *   times, and nothing fails.
 */
export async function fetchExactTimes(
  lists: readonly YoutubeList[],
  signal: AbortSignal,
): Promise<ReadonlyMap<string, string>> {
  const timesOfLists = await Promise.all(
    lists.map((list) => fetchExactTimesOfList(list.exactTimesFeedLink, signal)),
  );
  return new Map(timesOfLists.flatMap((timesOfList) => [...timesOfList]));
}

async function fetchExactTimesOfList(
  feedLink: string | null,
  signal: AbortSignal,
): Promise<ReadonlyMap<string, string>> {
  if (feedLink === null) {
    return new Map();
  }
  try {
    const feed = await fetchWebText(feedLink, { signal });
    return readLatestVideosFeed(feed.text);
  } catch (error) {
    if (isStoppedOnRequest(error)) {
      throw error;
    }
    return new Map();
  }
}
