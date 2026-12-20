import { isPlainObject } from "@shared/json/plain-object";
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
import { readApplePodcastsPage, type ApplePodcastsPageFacts } from "./apple-podcasts-page";

/** Apple's lookup, which gives a show's facts (its feed's address among them, for most shows) as JSON. */
const LOOKUP_ADDRESS = "https://itunes.apple.com/lookup";

/** For an episode its page doesn't hold: nothing tells it, so the feed will not have it either. */
const UNKNOWN_EPISODE: LinkedEpisodeHint = { guid: null, mediaUrl: null, title: null };

/**
 * Apple Podcasts as a way to a show's feed. A show's link is answered by Apple's lookup, and by the
 * show's page when the lookup names no feed; an episode's link by the episode's page, which also says
 * which entry of the feed the episode is.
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
  const lookupAddress = new URL(LOOKUP_ADDRESS);
  lookupAddress.searchParams.set("id", appleLink.showId);
  lookupAddress.searchParams.set("entity", "podcast");
  if (appleLink.countryCode !== null) {
    lookupAddress.searchParams.set("country", appleLink.countryCode);
  }
  try {
    return readLookupFeedUrl(await fetchWebJson(lookupAddress.href, { signal }));
  } catch (error) {
    if (isStoppedOnRequest(error)) {
      throw error;
    }
    return null;
  }
}

/** Returns the feed's address from a lookup's answer; null when it has none. */
function readLookupFeedUrl(lookupAnswer: unknown): string | null {
  const results = isPlainObject(lookupAnswer) ? lookupAnswer.results : undefined;
  const show: unknown = Array.isArray(results) ? results[0] : undefined;
  const feedUrl = isPlainObject(show) ? show.feedUrl : undefined;
  return typeof feedUrl === "string" && feedUrl !== "" ? feedUrl : null;
}

/** Creates the kind of source that is a show on Apple Podcasts, read through its podcast feed. */
export function createApplePodcastsKind(): SourceKind {
  return createFeedBackedKind("applePodcasts", applePodcastsFeedFinder);
}
