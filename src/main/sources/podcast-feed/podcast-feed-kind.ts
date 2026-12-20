import type { SourceKind } from "../source-kind";
import { createFeedBackedKind, type FoundShowFeed, type ShowFeedFinder } from "./feed-backed-kind";

/**
 * A podcast feed's own address as the way to the feed: the address is the feed's, as it is. Any web
 * address is taken for one (whether it is a feed shows when it is read), so this finder is asked last.
 */
const feedAddressFinder: ShowFeedFinder = {
  recognize(link) {
    const address = readWebAddress(link);
    return address ? { link: address, isOfOneItem: false } : null;
  },

  findFeed(link): Promise<FoundShowFeed> {
    return Promise.resolve({ feedUrl: link, showLink: link, linkedEpisode: null });
  },
};

/** Returns a link as a web address in its usual form; null when it is not an http or https address. */
function readWebAddress(link: string): string | null {
  if (!URL.canParse(link)) {
    return null;
  }
  const address = new URL(link);
  return address.protocol === "http:" || address.protocol === "https:" ? address.href : null;
}

/** Creates the kind of source that is a podcast feed (RSS) given by its own address. */
export function createPodcastFeedKind(): SourceKind {
  return createFeedBackedKind("podcastFeed", feedAddressFinder);
}
