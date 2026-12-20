import { fetchWebText } from "../../network/web-requests";
import {
  createFeedConditionHeaders,
  createFeedListState,
  type FeedListState,
} from "./feed-conditions";
import { parsePodcastFeed, type ParsedFeed } from "./feed-parsing";

/** The answer status of "not changed since the time or version the request named". */
const NOT_CHANGED_STATUS = 304;

/** What a feed's host is told it may answer with. */
const FEED_ACCEPT_HEADER = "application/rss+xml, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.8";

/** A feed as one request found it. */
export interface FeedReading {
  /** The feed; null when the host said it has not changed since the list state was made. */
  feed: ParsedFeed | null;
  /** What to give the next request. */
  listState: FeedListState;
}

/**
 * Fetches a podcast feed and reads it. Given the list state of an earlier reading, the host is asked only
 * for a feed that changed since. Fails plainly when the address can't be fetched or is not a podcast feed.
 */
export async function readPodcastFeed(
  feedUrl: string,
  listState: Readonly<FeedListState>,
  signal: AbortSignal,
): Promise<FeedReading> {
  const answer = await fetchWebText(feedUrl, {
    headers: { ...createFeedConditionHeaders(listState), accept: FEED_ACCEPT_HEADER },
    acceptedStatuses: [NOT_CHANGED_STATUS],
    signal,
  });
  if (answer.status === NOT_CHANGED_STATUS) {
    return { feed: null, listState: { ...listState } };
  }
  return {
    feed: parsePodcastFeed(answer.text, feedUrl),
    listState: createFeedListState(answer.headers.get("etag"), answer.headers.get("last-modified")),
  };
}
