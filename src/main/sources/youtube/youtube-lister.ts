import type { ListedEpisode } from "@shared/sources/listed-episode";
import { PlainFailure } from "../../failures/plain-failure";
import { sortLatestFirst } from "../episode-order";
import type { EpisodeListing, EpisodeListRequest, SourceDescription } from "../source-kind";
import { readListEntry, type ListFacts } from "./youtube-entries";
import {
  LatestEpisodeCollector,
  OlderEpisodeCollector,
  WholeListCollector,
} from "./youtube-entry-collecting";
import { applyExactTimes } from "./youtube-episode-dates";
import { fetchExactTimes } from "./youtube-exact-times";
import type { YoutubeListReader } from "./youtube-list-reader";
import {
  createLocator,
  getListsOfPlace,
  getPlaceOfChannel,
  getPlaceOfSource,
  LIST_ENDED_STATE,
  LIST_NOT_ENDED_STATE,
  type YoutubeList,
  type YoutubePlace,
} from "./youtube-places";

/** How many of a list's newest entries are read the first time the list is read. */
const FIRST_LISTING_ENTRY_COUNT = 60;

/** How many of a list's newest entries are read at most when looking for those not known yet. */
const LATER_LISTING_ENTRY_LIMIT = 300;

/** How many older episodes of each list one request for older ones gives. */
const OLDER_EPISODE_COUNT = 50;

/** A source's options before the user chose any: each as its kind has it by default. */
const DEFAULT_OPTIONS: Readonly<Record<string, boolean>> = {};

/** What one of a place's lists gave for a request. */
interface ListReading {
  episodes: ListedEpisode[];
  /** True when the app's list now reaches the list's end. */
  hasEnded: boolean;
}

/** A channel or a playlist as it is described from its link. */
type PlaceDescription = Pick<SourceDescription, "name" | "pictureUrl" | "locator" | "listing">;

/**
 * Lists the episodes of YouTube's channels and playlists: of a channel the newest of its tabs, down to
 * those already known, and older ones on request; a playlist whole every time.
 */
export class YoutubeLister {
  constructor(private readonly listReader: YoutubeListReader) {}

  /** Describes the channel or playlist at a place found from a link, with its first list. */
  async describePlace(linkedPlace: YoutubePlace, signal: AbortSignal): Promise<PlaceDescription> {
    const lists = getListsOfPlace(linkedPlace, DEFAULT_OPTIONS);
    const describedLists = await Promise.all(
      lists.map((list) => this.listReader.describeList(list, getFirstEntryLimit(list), signal)),
    );
    const facts = describedLists.find((described) => described !== null);
    if (!facts) {
      throw new PlainFailure(`This ${linkedPlace.form} has nothing to list.`);
    }
    const place =
      linkedPlace.form === "channel" && facts.channelId !== null
        ? getPlaceOfChannel(facts.channelId)
        : linkedPlace;
    const readings = lists.map((list, index) =>
      readDescribedList(list, describedLists[index] ?? null),
    );
    // The lists of the place as it is now known (by the channel's id) have the feeds of exact times
    const episodes = await withExactTimes(
      getListsOfPlace(place, DEFAULT_OPTIONS),
      readings,
      signal,
    );
    return {
      name: getPlaceName(linkedPlace, facts),
      pictureUrl: facts.pictureUrl,
      locator: createLocator(place),
      listing: createListing(lists, readings, episodes, {}),
    };
  }

  /** Lists a source's newest episodes. */
  async listLatest(request: EpisodeListRequest): Promise<EpisodeListing> {
    const place = getPlaceOfSource(request.source);
    const lists = getListsOfPlace(place, request.source.options);
    const readings = await Promise.all(lists.map((list) => this.readLatest(list, request)));
    const episodes = await withExactTimes(lists, readings, request.signal);
    return createListing(lists, readings, episodes, request.listState);
  }

  /** Lists the next episodes after those known, of each of a source's lists that has older ones. */
  async listOlder(request: EpisodeListRequest): Promise<EpisodeListing> {
    const place = getPlaceOfSource(request.source);
    const lists = getListsOfPlace(place, request.source.options);
    const readings = await Promise.all(lists.map((list) => this.readOlder(list, request)));
    return createListing(lists, readings, collectEpisodes(readings), request.listState);
  }

  private async readLatest(list: YoutubeList, request: EpisodeListRequest): Promise<ListReading> {
    const { knownEpisodeIds, listState, signal } = request;
    if (list.isInOwnOrder) {
      const whole = await this.listReader.readEntries(
        list,
        null,
        () => new WholeListCollector(),
        signal,
      );
      return { episodes: whole.collector.episodes, hasEnded: whole.hasReachedListEnd };
    }
    const endedState = listState[list.endedStateKey];
    const latest = await this.listReader.readEntries(
      list,
      endedState === undefined ? FIRST_LISTING_ENTRY_COUNT : LATER_LISTING_ENTRY_LIMIT,
      () => new LatestEpisodeCollector(knownEpisodeIds),
      signal,
    );
    return {
      episodes: latest.collector.episodes,
      // What joins the known episodes reaches as far down the list as they did
      hasEnded:
        latest.hasReachedListEnd ||
        (latest.collector.hasReachedKnownEpisodes && endedState === LIST_ENDED_STATE),
    };
  }

  /** Reads a list's next older episodes; null for a list that has none to give. */
  private async readOlder(
    list: YoutubeList,
    request: EpisodeListRequest,
  ): Promise<ListReading | null> {
    // A list never read gets its first reading with the latest; one in its own order is always whole
    if (list.isInOwnOrder || request.listState[list.endedStateKey] !== LIST_NOT_ENDED_STATE) {
      return null;
    }
    const older = await this.listReader.readEntries(
      list,
      null,
      () => new OlderEpisodeCollector(request.knownEpisodeIds, OLDER_EPISODE_COUNT),
      request.signal,
    );
    return { episodes: older.collector.episodes, hasEnded: older.hasReachedListEnd };
  }
}

/** Returns how many entries a list's first reading takes; null for all of them. */
function getFirstEntryLimit(list: YoutubeList): number | null {
  return list.isInOwnOrder ? null : FIRST_LISTING_ENTRY_COUNT;
}

/** Makes a list's first reading from its description; a tab that the channel doesn't have gave nothing. */
function readDescribedList(list: YoutubeList, facts: ListFacts | null): ListReading {
  const entryLimit = getFirstEntryLimit(list);
  const entries = facts?.entries ?? [];
  return {
    episodes: entries.flatMap((entry) => readListEntry(entry, list.entryForm).episode ?? []),
    hasEnded: entryLimit === null || entries.length < entryLimit,
  };
}

/** Returns a place's name: a playlist's own title, a channel's name. */
function getPlaceName(place: YoutubePlace, facts: ListFacts): string {
  return place.form === "playlist"
    ? (facts.title ?? "YouTube playlist")
    : (facts.channelName ?? facts.title ?? "YouTube channel");
}

function collectEpisodes(readings: readonly (ListReading | null)[]): ListedEpisode[] {
  return readings.flatMap((reading) => reading?.episodes ?? []);
}

/** Returns what the lists gave, with the exact times of the lists' newest videos. */
async function withExactTimes(
  lists: readonly YoutubeList[],
  readings: readonly ListReading[],
  signal: AbortSignal,
): Promise<ListedEpisode[]> {
  return applyExactTimes(collectEpisodes(readings), await fetchExactTimes(lists, signal));
}

/**
 * Makes a request's listing.
 *
 * @param readings What each list gave, in the lists' order; null for a list that was not read (what was
 *   known of its end stays).
 * @param previousListState The list state before the request.
 */
function createListing(
  lists: readonly YoutubeList[],
  readings: readonly (ListReading | null)[],
  episodes: readonly ListedEpisode[],
  previousListState: Readonly<Record<string, string>>,
): EpisodeListing {
  const listState: Record<string, string> = {};
  lists.forEach((list, index) => {
    const reading = readings[index];
    const endedState = reading
      ? toEndedState(reading.hasEnded)
      : previousListState[list.endedStateKey];
    if (endedState !== undefined) {
      listState[list.endedStateKey] = endedState;
    }
  });
  return {
    episodes: sortLatestFirst(episodes),
    // Never "all": a video that YouTube stops listing stays in the app's list
    coverage: "part",
    hasOlder: lists.some(
      (list) => !list.isInOwnOrder && listState[list.endedStateKey] !== LIST_ENDED_STATE,
    ),
    listState,
  };
}

function toEndedState(hasEnded: boolean): string {
  return hasEnded ? LIST_ENDED_STATE : LIST_NOT_ENDED_STATE;
}
