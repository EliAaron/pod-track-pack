import { XMLParser } from "fast-xml-parser";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { isPlainObject } from "@shared/json/plain-object";
import { readTextField } from "./json-fields";

// YouTube's own feed of a channel's or a playlist's latest videos tells what a list doesn't: a video's
// exact time (a list gives it roughly, "3 weeks ago") and its original title (a list may translate it).

/** What YouTube's feed tells of a video. */
export interface FeedVideo {
  /** When it came out (ISO time); null for an entry without a time that can be read. */
  publishedAt: string | null;
  /** Its title as the channel wrote it; null for an entry without one. */
  title: string | null;
}

const feedParser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  htmlEntities: true,
  isArray: (_tagName, tagPath) => tagPath === "feed.entry",
});

/**
 * Reads YouTube's feed of latest videos.
 *
 * @returns The videos by their ids; nothing for a feed that can't be read.
 */
export function readLatestVideosFeed(feedXml: string): Map<string, FeedVideo> {
  const videosById = new Map<string, FeedVideo>();
  for (const entry of readFeedEntries(feedXml)) {
    const videoId = readTextField(entry, "yt:videoId");
    if (videoId !== null) {
      videosById.set(videoId, {
        publishedAt: readTime(readTextField(entry, "published")),
        title: readTextField(entry, "title"),
      });
    }
  }
  return videosById;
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

function readTime(timeText: string | null): string | null {
  const milliseconds = Date.parse(timeText ?? "");
  return Number.isNaN(milliseconds) ? null : new Date(milliseconds).toISOString();
}

/** Returns the episodes with the exact times of those that the feed gives one. */
export function applyExactTimes(
  episodes: readonly ListedEpisode[],
  feedVideos: ReadonlyMap<string, FeedVideo>,
): ListedEpisode[] {
  return episodes.map((episode) => {
    const publishedAt = feedVideos.get(episode.id)?.publishedAt ?? null;
    return publishedAt === null
      ? episode
      : { ...episode, publishedAt, isPublishedAtApproximate: false };
  });
}
