import { isPlainObject } from "@shared/json/plain-object";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { findLinkedFeedEpisode } from "../podcast-feed/linked-feed-episode";
import { readApplePodcastsLink } from "./apple-podcasts-links";

// Reads the answers of Apple's lookup, which gives a show's facts, and its latest episodes' when asked
// for them, as JSON.

/** Returns the address of the show's feed from a lookup's answer; null when it names none. */
export function readLookupFeedUrl(lookupAnswer: unknown): string | null {
  const show = readLookupResults(lookupAnswer)[0];
  const feedUrl = show?.feedUrl;
  return typeof feedUrl === "string" && feedUrl !== "" ? feedUrl : null;
}

/**
 * Returns the Apple Podcasts pages of a feed's episodes, by the episodes' ids, from the answer of a lookup
 * of the show's episodes: each episode the answer lists is found in the feed by its id there, otherwise by
 * its sound file. An episode the answer doesn't list (it gives only a show's latest) is left out.
 */
export function readLookupEpisodePages(
  lookupAnswer: unknown,
  episodes: readonly ListedEpisode[],
  feedUrl: string,
): Map<string, string> {
  const pageUrlsById = new Map<string, string>();
  for (const result of readLookupResults(lookupAnswer)) {
    const pageUrl = readEpisodePageUrl(result.trackViewUrl);
    const hint = { guid: readText(result.episodeGuid), mediaUrl: readText(result.episodeUrl) };
    const episode =
      pageUrl === null ? null : findLinkedFeedEpisode(episodes, { ...hint, title: null }, feedUrl);
    if (pageUrl !== null && episode && !pageUrlsById.has(episode.id)) {
      pageUrlsById.set(episode.id, pageUrl);
    }
  }
  return pageUrlsById;
}

/** Returns what a lookup's answer lists; nothing for an answer of another shape. */
function readLookupResults(lookupAnswer: unknown): Record<string, unknown>[] {
  const results = isPlainObject(lookupAnswer) ? lookupAnswer.results : undefined;
  return Array.isArray(results) ? results.filter(isPlainObject) : [];
}

/** Returns an episode's page from the link a lookup gives of it, in its tidy form; null for any other link. */
function readEpisodePageUrl(storeLink: unknown): string | null {
  const appleLink = typeof storeLink === "string" ? readApplePodcastsLink(storeLink) : null;
  return appleLink && appleLink.episodeId !== null ? appleLink.link : null;
}

/** Returns a value that is a text with something in it; null for anything else. */
function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}
