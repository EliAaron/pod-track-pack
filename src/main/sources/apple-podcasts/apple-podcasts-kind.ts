import { isStoppedOnRequest, PlainFailure } from "../../failures/plain-failure";
import { fetchWebJson, fetchWebText } from "../../network/web-requests";
import {
  createFeedBackedKind,
  type FoundShowFeed,
  type ShowFeedFinder,
} from "../podcast-feed/feed-backed-kind";
import type { LinkedEpisodeHint } from "../podcast-feed/linked-feed-episode";
import type { SourceKind } from "../source-kind";
import { readApplePodcastsLink, type ApplePodcastsLink } from "./apple-podcasts-links";
import { readLookupEpisodePages, readLookupFeedUrl } from "./apple-podcasts-lookup";
import { readApplePodcastsPage, type ApplePodcastsPageFacts } from "./apple-podcasts-page";

/** Apple's lookup, which gives a show's facts (its feed's address among them, for most shows) as JSON. */
const LOOKUP_ADDRESS = "https://itunes.apple.com/lookup";

/** The most of a show's latest episodes the lookup gives. */
const MOST_LOOKED_UP_EPISODES = 200;

/** For an episode its page doesn't hold: nothing tells it, so the feed will not have it either. */
const UNKNOWN_EPISODE: LinkedEpisodeHint = { guid: null, mediaUrl: null, title: null };

/**
 * Apple Podcasts as a way to a show's feed. A show's link is answered by Apple's lookup, and by the
 * show's page when the lookup names no feed; an episode's link by the episode's page, which also says
 * which entry of the feed the episode is. The lookup also gives the pages of a show's latest episodes (of
 * most shows).
 */
const applePodcastsFeedFinder: ShowFeedFinder = {
  recognize(link) {
    const appleLink = readApplePodcastsLink(link);
    return appleLink ? { link: appleLink.link, isOfOneItem: appleLink.episodeId !== null } : null;
  },

  async findFeed(link, signal): Promise<FoundShowFeed> {
    const appleLink = readApplePodcastsLink(link);
    if (!appleLink) {
      throw new PlainFailure("This is not an Apple Podcasts link.");
    }
    const isOfEpisode = appleLink.episodeId !== null;
    // An episode's page is needed anyway, to tell the episode; it names the feed too
    const episodePage = isOfEpisode ? await readPage(appleLink.link, appleLink, signal) : null;
    const feedUrl =
      episodePage?.feedUrl ??
      (await lookUpFeedUrl(appleLink, signal)) ??
      (isOfEpisode ? null : (await readPage(appleLink.showLink, appleLink, signal)).feedUrl);
    if (feedUrl === null) {
      throw new PlainFailure("This show has no public feed: it can be heard only in Apple's app.");
    }
    return {
      feedUrl,
      showLink: appleLink.showLink,
      linkedEpisode: isOfEpisode ? (episodePage?.episode ?? UNKNOWN_EPISODE) : null,
    };
  },

  async findEpisodePages({ showLink, feedUrl, episodes, signal }) {
    const appleLink = readApplePodcastsLink(showLink);
    if (!appleLink) {
      return new Map();
    }
    const lookupAddress = createLookupAddress(appleLink, "podcastEpisode");
    lookupAddress.searchParams.set("limit", String(MOST_LOOKED_UP_EPISODES));
    const lookupAnswer = await fetchWebJson(lookupAddress.href, { signal });
    return readLookupEpisodePages(lookupAnswer, episodes, feedUrl);
  },
};

/** Fetches an Apple Podcasts page and reads the show's and the link's episode's facts from it. */
async function readPage(
  pageLink: string,
  appleLink: ApplePodcastsLink,
  signal: AbortSignal,
): Promise<ApplePodcastsPageFacts> {
  const page = await fetchWebText(pageLink, { signal });
  return readApplePodcastsPage(page.text, appleLink.showId, appleLink.episodeId);
}

/**
 * Asks Apple's lookup for the address of a show's feed. Returns null when it names none or can't be
 * asked (the show's page is then read instead).
 */
async function lookUpFeedUrl(
  appleLink: ApplePodcastsLink,
  signal: AbortSignal,
): Promise<string | null> {
  try {
    const lookupAddress = createLookupAddress(appleLink, "podcast");
    return readLookupFeedUrl(await fetchWebJson(lookupAddress.href, { signal }));
  } catch (error) {
    if (isStoppedOnRequest(error)) {
      throw error;
    }
    return null;
  }
}

/**
 * Returns the address that asks Apple's lookup about a show: for the show itself ("podcast"), or for its
 * latest episodes too ("podcastEpisode"), in the store of the link's country.
 */
function createLookupAddress(
  appleLink: ApplePodcastsLink,
  entity: "podcast" | "podcastEpisode",
): URL {
  const lookupAddress = new URL(LOOKUP_ADDRESS);
  lookupAddress.searchParams.set("id", appleLink.showId);
  lookupAddress.searchParams.set("entity", entity);
  if (appleLink.countryCode !== null) {
    lookupAddress.searchParams.set("country", appleLink.countryCode);
  }
  return lookupAddress;
}

/** Creates the kind of source that is a show on Apple Podcasts, read through its podcast feed. */
export function createApplePodcastsKind(): SourceKind {
  return createFeedBackedKind("applePodcasts", applePodcastsFeedFinder);
}
