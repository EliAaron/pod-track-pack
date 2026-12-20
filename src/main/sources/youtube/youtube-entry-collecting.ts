import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { ReadListEntry } from "./youtube-entries";

/** Takes a list's entries one by one, from the list's start. */
export interface EntryCollector {
  /** Takes the next entry. Returns true once no more entries are needed. */
  take(entry: ReadListEntry): boolean;
}

/**
 * How many known episodes in a row tell that the rest of a channel's tab is known too. One alone doesn't:
 * a video the channel shows late (it was private at first) stands between known ones.
 */
const KNOWN_EPISODES_IN_A_ROW_TO_STOP_AT = 3;

/**
 * Collects the newest episodes of a list that has its newest first: everything down to the episodes
 * already known (those met on the way too, which refreshes what is known of them).
 */
export class LatestEpisodeCollector implements EntryCollector {
  readonly episodes: ListedEpisode[] = [];
  private knownEpisodesInARow = 0;

  constructor(private readonly knownEpisodeIds: ReadonlySet<string>) {}

  /** True once the known episodes were reached: what was collected joins what is known, with no gap. */
  get hasReachedKnownEpisodes(): boolean {
    return this.knownEpisodesInARow >= KNOWN_EPISODES_IN_A_ROW_TO_STOP_AT;
  }

  take(entry: ReadListEntry): boolean {
    if (entry.episode === null) {
      return false;
    }
    this.episodes.push(entry.episode);
    this.knownEpisodesInARow = this.knownEpisodeIds.has(entry.episode.id)
      ? this.knownEpisodesInARow + 1
      : 0;
    return this.hasReachedKnownEpisodes;
  }
}

/**
 * Collects the next episodes after the known ones of a list that has its newest first: those that are
 * not known and come after a known one, up to a number of them. What stands before every known episode
 * is newer than them all, and is left to the next request for the latest.
 */
export class OlderEpisodeCollector implements EntryCollector {
  readonly episodes: ListedEpisode[] = [];
  private hasPassedKnownEpisode = false;

  constructor(
    private readonly knownEpisodeIds: ReadonlySet<string>,
    private readonly wantedEpisodeCount: number,
  ) {}

  take(entry: ReadListEntry): boolean {
    if (entry.videoId !== null && this.knownEpisodeIds.has(entry.videoId)) {
      this.hasPassedKnownEpisode = true;
    } else if (this.hasPassedKnownEpisode && entry.episode !== null) {
      this.episodes.push(entry.episode);
    }
    return this.episodes.length >= this.wantedEpisodeCount;
  }
}

/** Collects every episode of a list. */
export class WholeListCollector implements EntryCollector {
  readonly episodes: ListedEpisode[] = [];

  take(entry: ReadListEntry): boolean {
    if (entry.episode !== null) {
      this.episodes.push(entry.episode);
    }
    return false;
  }
}
