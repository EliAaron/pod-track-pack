import type { SourceKindId } from "@shared/sources/source-kinds";
import { isStoppedOnRequest, PlainFailure } from "../../failures/plain-failure";
import type {
  EpisodeListing,
  EpisodeListRequest,
  FetchedSound,
  LinkedItemDescription,
  RecognizedLink,
  SoundFetchRequest,
  SourceDescription,
  SourceKind,
} from "../source-kind";
import { readPodcastFeed, type FeedReading } from "./feed-reader";
import { describeFeedSoundFormat, fetchFeedEpisodeSound } from "./feed-sound";
import { findLinkedFeedEpisode, type LinkedEpisodeHint } from "./linked-feed-episode";

/** The key of a feed's address in a source's locator. */
const FEED_URL_LOCATOR_KEY = "feedUrl";

/** A show's podcast feed as found from a link. */
export interface FoundShowFeed {
  feedUrl: string;
  /** The link of the show itself, in its tidy form (for an episode's link: its show's). */
  showLink: string;
  /** What tells the episode the link was of in the feed; null for a show's link. */
  linkedEpisode: LinkedEpisodeHint | null;
}

/**
 * How one place that lists podcasts (a directory such as Apple Podcasts, or the feed's own address) leads
 * to a show's feed. A kind of source that reads its shows through their feeds is one of these.
 */
export interface ShowFeedFinder {
  /** Returns the link in its tidy form and whether it is of one episode; null for a link not its own. */
  recognize(link: string): Pick<RecognizedLink, "link" | "isOfOneItem"> | null;
  /** Finds the feed of the show a recognized link leads to. Fails plainly when the show has none. */
  findFeed(link: string, signal: AbortSignal): Promise<FoundShowFeed>;
}

/**
 * Creates a kind of source that reads its shows through their podcast feeds: the finder leads from a
 * link to the feed, and everything else is the feed's. When a feed's address stops answering, the finder
 * is asked again, and a new address is handed back to be kept with the source.
 */
export function createFeedBackedKind(kindId: SourceKindId, finder: ShowFeedFinder): SourceKind {
  return new FeedBackedKind(kindId, finder);
}

class FeedBackedKind implements SourceKind {
  constructor(
    readonly id: SourceKindId,
    private readonly finder: ShowFeedFinder,
  ) {}

  recognize(link: string): RecognizedLink | null {
    const recognizedLink = this.finder.recognize(link);
    return recognizedLink ? { kindId: this.id, ...recognizedLink } : null;
  }

  async describe(link: RecognizedLink, signal: AbortSignal): Promise<SourceDescription> {
    const foundFeed = await this.finder.findFeed(link.link, signal);
    const { feed, listState } = await readWholeFeed(foundFeed.feedUrl, signal);
    const linkedEpisode =
      foundFeed.linkedEpisode &&
      findLinkedFeedEpisode(feed.episodes, foundFeed.linkedEpisode, foundFeed.feedUrl);
    return {
      kindId: this.id,
      link: foundFeed.showLink,
      name: feed.name,
      pictureUrl: feed.pictureUrl,
      locator: { [FEED_URL_LOCATOR_KEY]: foundFeed.feedUrl },
      listing: { episodes: feed.episodes, coverage: "all", hasOlder: false, listState },
      linkedEpisodeId: linkedEpisode?.id ?? null,
    };
  }

  async listEpisodes(request: EpisodeListRequest): Promise<EpisodeListing> {
    if (request.range === "older") {
      // A feed is always read whole, so nothing older is left to ask for
      return {
        episodes: [],
        coverage: "part",
        hasOlder: false,
        listState: { ...request.listState },
      };
    }
    const feedUrl = request.source.locator[FEED_URL_LOCATOR_KEY];
    if (feedUrl === undefined) {
      return this.listFromFeedFoundAgain(request, undefined);
    }
    try {
      return await listFeed(feedUrl, request);
    } catch (error) {
      if (isStoppedOnRequest(error)) {
        throw error;
      }
      return this.listFromFeedFoundAgain(request, { feedUrl, failure: error });
    }
  }

  fetchSound(request: SoundFetchRequest): Promise<FetchedSound> {
    return fetchFeedEpisodeSound(request);
  }

  async describeItem(link: RecognizedLink, signal: AbortSignal): Promise<LinkedItemDescription> {
    const foundFeed = link.isOfOneItem ? await this.finder.findFeed(link.link, signal) : null;
    if (!foundFeed?.linkedEpisode) {
      throw new PlainFailure("This link is of a whole show, not of one episode.");
    }
    const { feed } = await readWholeFeed(foundFeed.feedUrl, signal);
    const episode = findLinkedFeedEpisode(
      feed.episodes,
      foundFeed.linkedEpisode,
      foundFeed.feedUrl,
    );
    if (!episode) {
      throw new PlainFailure("This episode is not in the show's feed (any more).");
    }
    return {
      kindId: this.id,
      episode,
      sourceName: feed.name,
      pictureUrl: feed.pictureUrl,
      videoQualities: [],
      audioFormats: [describeFeedSoundFormat(episode)].filter((format) => format !== null),
    };
  }

  /**
   * Asks the finder for the show's feed again and lists from it, when it is at another address than the
   * one that failed (shows move between hosts). Otherwise fails with the failure of the known address.
   */
  private async listFromFeedFoundAgain(
    request: EpisodeListRequest,
    failed: { feedUrl: string; failure: unknown } | undefined,
  ): Promise<EpisodeListing> {
    let foundFeed: FoundShowFeed;
    try {
      foundFeed = await this.finder.findFeed(request.source.link, request.signal);
    } catch (error) {
      throw isStoppedOnRequest(error) || !failed ? error : failed.failure;
    }
    if (failed && foundFeed.feedUrl === failed.feedUrl) {
      throw failed.failure;
    }
    // The list state was the old address's: the new one is read whole
    const listing = await listFeed(foundFeed.feedUrl, { ...request, listState: {} });
    return { ...listing, locator: { [FEED_URL_LOCATOR_KEY]: foundFeed.feedUrl } };
  }
}

/** Reads a feed whatever was known of it before. */
async function readWholeFeed(
  feedUrl: string,
  signal: AbortSignal,
): Promise<FeedReading & { feed: NonNullable<FeedReading["feed"]> }> {
  const reading = await readPodcastFeed(feedUrl, {}, signal);
  if (!reading.feed) {
    // Can't happen: only a request that names an earlier reading is answered with "not changed"
    throw new PlainFailure("The feed's host gave no feed.");
  }
  return { feed: reading.feed, listState: reading.listState };
}

/**
 * Lists a feed's episodes for a request: all of them, or "unchanged" when the host says the feed is as
 * the request's list state knows it (asked only while episodes of it are known).
 */
async function listFeed(
  feedUrl: string,
  request: Pick<EpisodeListRequest, "knownEpisodeIds" | "listState" | "signal">,
): Promise<EpisodeListing> {
  const knownListState = request.knownEpisodeIds.size > 0 ? request.listState : {};
  const { feed, listState } = await readPodcastFeed(feedUrl, knownListState, request.signal);
  return feed
    ? { episodes: feed.episodes, coverage: "all", hasOlder: false, listState }
    : { episodes: [], coverage: "unchanged", hasOlder: false, listState };
}
