import { isStoppedOnRequest } from "../../failures/plain-failure";
import { fetchWebText } from "../../network/web-requests";
import { readLatestVideosFeed, type FeedVideo } from "./youtube-feed-videos";
import type { YoutubeList } from "./youtube-places";

/**
 * Asks YouTube's own feeds for the lists' first videos (of a channel's tab: its newest).
 *
 * @returns The videos by their ids. The feeds are an extra: one that can't be had gives no videos, and
 *   nothing fails.
 */
export async function fetchFeedVideos(
  lists: readonly YoutubeList[],
  signal: AbortSignal,
): Promise<ReadonlyMap<string, FeedVideo>> {
  const videosOfLists = await Promise.all(
    lists.map((list) => fetchFeedVideosOfList(list.feedLink, signal)),
  );
  return new Map(videosOfLists.flatMap((videosOfList) => [...videosOfList]));
}

async function fetchFeedVideosOfList(
  feedLink: string | null,
  signal: AbortSignal,
): Promise<ReadonlyMap<string, FeedVideo>> {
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
