import { isPlainObject } from "@shared/json/plain-object";
import type { LinkedEpisodeHint } from "../podcast-feed/linked-feed-episode";

/** What an Apple Podcasts page says of a show and of one of its episodes. */
export interface ApplePodcastsPageFacts {
  /** The address of the show's feed; null when the page names none. */
  feedUrl: string | null;
  /** What tells the asked-for episode in the feed; null when the page doesn't hold the episode. */
  episode: LinkedEpisodeHint | null;
}

/** The page's own data, which it carries as JSON inside this script element. */
const PAGE_DATA_PATTERN = /<script\b[^>]*\bid="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/;

/**
 * Reads an Apple Podcasts page (a show's or an episode's) from its HTML: the show's feed address, and
 * what the page says of one episode. The page names other shows too (e.g. suggestions), so the show and
 * the episode are found by their numbers.
 */
export function readApplePodcastsPage(
  pageHtml: string,
  showId: string,
  episodeId: string | null,
): ApplePodcastsPageFacts {
  const pageData = readPageData(pageHtml);
  const show = findObject(
    pageData,
    (node) => readNumberText(node.adamId) === showId && readString(node.feedUrl) !== null,
  );
  const episode =
    episodeId === null
      ? null
      : findObject(
          pageData,
          (node) =>
            isStoreLinkOfEpisode(node.storeUrl, episodeId) &&
            (readString(node.guid) ?? readString(node.streamUrl)) !== null,
        );
  return {
    feedUrl: show ? readString(show.feedUrl) : null,
    episode: episode
      ? {
          guid: readString(episode.guid),
          mediaUrl: readString(episode.streamUrl),
          title: readString(episode.title),
        }
      : null,
  };
}

/** Returns the page's own data; nothing when the page carries none that can be read. */
function readPageData(pageHtml: string): unknown {
  const pageDataJson = PAGE_DATA_PATTERN.exec(pageHtml)?.[1];
  if (pageDataJson === undefined) {
    return undefined;
  }
  try {
    return JSON.parse(pageDataJson) as unknown;
  } catch {
    return undefined;
  }
}

/** Returns the first object anywhere inside a JSON value that the test accepts; null when none does. */
function findObject(
  value: unknown,
  isWanted: (node: Record<string, unknown>) => boolean,
): Record<string, unknown> | null {
  if (Array.isArray(value)) {
    return findInChildren(value, isWanted);
  }
  if (!isPlainObject(value)) {
    return null;
  }
  return isWanted(value) ? value : findInChildren(Object.values(value), isWanted);
}

function findInChildren(
  children: readonly unknown[],
  isWanted: (node: Record<string, unknown>) => boolean,
): Record<string, unknown> | null {
  for (const child of children) {
    const found = findObject(child, isWanted);
    if (found) {
      return found;
    }
  }
  return null;
}

/** True for a store link that carries the episode's number (its "i"). */
function isStoreLinkOfEpisode(storeLink: unknown, episodeId: string): boolean {
  const link = readString(storeLink);
  return link !== null && URL.canParse(link) && new URL(link).searchParams.get("i") === episodeId;
}

/** Returns a value that is a text with something in it; null for anything else. */
function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

/** Returns a number written as text or as a number, as text; null for anything else. */
function readNumberText(value: unknown): string | null {
  return typeof value === "number" ? String(value) : readString(value);
}
