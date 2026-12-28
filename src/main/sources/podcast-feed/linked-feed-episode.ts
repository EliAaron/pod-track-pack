import type { ListedEpisode } from "@shared/sources/listed-episode";
import { removeAddressQuery } from "../../network/address-text";
import { createFeedEpisodeId } from "./feed-episode-id";
import { tidyFeedText } from "./feed-values";

/** What a show's page says of the one episode a link is of, to find it in the show's feed by. */
export interface LinkedEpisodeHint {
  /** The episode's `guid` in the feed, where the page gives it. */
  guid: string | null;
  /** The address of its sound file, where the page gives it. */
  mediaUrl: string | null;
  title: string | null;
}

/**
 * Finds the entry of a feed that a link's episode is: by its id, otherwise by its sound file's address
 * (the whole address, then the file's name alone, since hosts put tracking addresses in front), otherwise
 * by its title. A sound file's name or a title that several entries share finds none.
 */
export function findLinkedFeedEpisode(
  episodes: readonly ListedEpisode[],
  hint: LinkedEpisodeHint,
  feedUrl: string,
): ListedEpisode | null {
  const readMediaUrl = (episode: ListedEpisode) => episode.mediaUrl;
  return (
    findByGuid(episodes, hint, feedUrl) ??
    findOnly(episodes, hint.mediaUrl, readMediaUrl, removeAddressQuery) ??
    findOnly(episodes, hint.mediaUrl, readMediaUrl, readFileName) ??
    findOnly(episodes, hint.title, (episode) => episode.title, tidyFeedText)
  );
}

function findByGuid(
  episodes: readonly ListedEpisode[],
  hint: LinkedEpisodeHint,
  feedUrl: string,
): ListedEpisode | null {
  if (hint.guid === null) {
    return null;
  }
  const episodeId = createFeedEpisodeId(
    { guid: hint.guid, mediaUrl: hint.mediaUrl ?? "" },
    feedUrl,
  );
  return episodes.find((episode) => episode.id === episodeId) ?? null;
}

/**
 * Returns the one episode with the hint's value, both tidied the same way and compared with upper and
 * lower case aside. Null when the hint has no value, or when no episode or several have it.
 */
function findOnly(
  episodes: readonly ListedEpisode[],
  hintValue: string | null,
  readEpisodeValue: (episode: ListedEpisode) => string | null,
  tidyValue: (value: string) => string,
): ListedEpisode | null {
  const toComparable = (value: string | null) => tidyValue(value ?? "").toLowerCase();
  const wantedValue = toComparable(hintValue);
  if (wantedValue === "") {
    return null;
  }
  const matches = episodes.filter(
    (episode) => toComparable(readEpisodeValue(episode)) === wantedValue,
  );
  return matches.length === 1 ? (matches[0] ?? null) : null;
}

/** Returns the file name at the end of an address, e.g. "BVDWV2893436443.mp3". */
function readFileName(address: string): string {
  return removeAddressQuery(address).split("/").at(-1) ?? "";
}
