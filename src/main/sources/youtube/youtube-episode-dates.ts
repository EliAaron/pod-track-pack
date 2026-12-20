import { XMLParser } from "fast-xml-parser";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { isPlainObject } from "@shared/json/plain-object";
import { readTextField } from "./json-fields";

// The times of YouTube's episodes: a list gives them roughly ("3 weeks ago"), and YouTube's own feed of
// a channel's or a playlist's latest videos gives those videos' exact times.

const feedParser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  isArray: (_tagName, tagPath) => tagPath === "feed.entry",
});

/**
 * Reads YouTube's feed of latest videos.
 *
 * @returns The time each video came out (ISO time), by the video's id; nothing for a feed that can't be
 *   read.
 */
export function readLatestVideosFeed(feedXml: string): Map<string, string> {
  const publishedAtByVideoId = new Map<string, string>();
  for (const entry of readFeedEntries(feedXml)) {
    const videoId = readTextField(entry, "yt:videoId");
    const publishedMilliseconds = Date.parse(readTextField(entry, "published") ?? "");
    if (videoId !== null && !Number.isNaN(publishedMilliseconds)) {
      publishedAtByVideoId.set(videoId, new Date(publishedMilliseconds).toISOString());
    }
  }
  return publishedAtByVideoId;
}

function readFeedEntries(feedXml: string): Record<string, unknown>[] {
  try {
    const parsed: unknown = feedParser.parse(feedXml);
    const feed = isPlainObject(parsed) ? parsed.feed : undefined;
    const entries = isPlainObject(feed) ? feed.entry : undefined;
    return Array.isArray(entries) ? entries.filter(isPlainObject) : [];
  } catch {
    return [];
  }
}

/** Returns the episodes with the exact times of those that have one. */
export function applyExactTimes(
  episodes: readonly ListedEpisode[],
  publishedAtByVideoId: ReadonlyMap<string, string>,
): ListedEpisode[] {
  return episodes.map((episode) => {
    const publishedAt = publishedAtByVideoId.get(episode.id);
    return publishedAt === undefined
      ? episode
      : { ...episode, publishedAt, isPublishedAtApproximate: false };
  });
}

/** Returns the episodes latest first; those whose time is not known come last, in the order given. */
export function sortLatestFirst(episodes: readonly ListedEpisode[]): ListedEpisode[] {
  const timeOf = (episode: ListedEpisode) =>
    episode.publishedAt === null ? Number.NEGATIVE_INFINITY : Date.parse(episode.publishedAt);
  return [...episodes].sort((first, second) => {
    const firstTime = timeOf(first);
    const secondTime = timeOf(second);
    return firstTime === secondTime ? 0 : secondTime - firstTime;
  });
}
