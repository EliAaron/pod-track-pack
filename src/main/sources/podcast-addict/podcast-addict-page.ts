/**
 * Where a Podcast Addict show page names the show's feed, as JSON values: in its description of the show
 * ("webFeed"), and in the settings of its episode list ("podcastUrl").
 */
const FEED_URL_PATTERNS = [
  /"webFeed"\s*:\s*("(?:[^"\\]|\\.)*")/,
  /"podcastUrl"\s*:\s*("(?:[^"\\]|\\.)*")/,
];

/** Reads the address of a show's feed from the HTML of its Podcast Addict page; null when it names none. */
export function readPodcastAddictFeedUrl(pageHtml: string): string | null {
  for (const pattern of FEED_URL_PATTERNS) {
    const feedUrl = readJsonText(pattern.exec(pageHtml)?.[1]);
    if (feedUrl !== null && /^https?:\/\//i.test(feedUrl)) {
      return feedUrl;
    }
  }
  return null;
}

/** What an episode's own page on Podcast Addict says of the episode it shows. */
interface PageEpisode {
  /** Its show's number on Podcast Addict. */
  showId: string;
  /** The address of its sound file. */
  mediaUrl: string;
}

/** The page's description of the episode it shows, as JSON in a script element of its own. */
const CURRENT_EPISODE_PATTERN =
  /<script[^>]*\bid="episode-playlist-current"[^>]*>([\s\S]*?)<\/script>/i;

/** Reads which episode an episode's own Podcast Addict page shows; null when the page doesn't say. */
export function readPodcastAddictPageEpisode(pageHtml: string): PageEpisode | null {
  const jsonText = CURRENT_EPISODE_PATTERN.exec(pageHtml)?.[1];
  if (jsonText === undefined) {
    return null;
  }
  try {
    const episode: unknown = JSON.parse(jsonText);
    if (typeof episode !== "object" || episode === null) {
      return null;
    }
    const { podcastId, audioUrl } = episode as Record<string, unknown>;
    const showId = typeof podcastId === "number" ? String(podcastId) : podcastId;
    return typeof showId === "string" &&
      /^\d+$/.test(showId) &&
      typeof audioUrl === "string" &&
      /^https?:\/\//i.test(audioUrl)
      ? { showId, mediaUrl: audioUrl }
      : null;
  } catch {
    return null;
  }
}

/** Reads a JSON text value (with its quotes), e.g. one with "\/" for "/"; null when it can't be read. */
function readJsonText(jsonText: string | undefined): string | null {
  if (jsonText === undefined) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(jsonText);
    return typeof value === "string" ? value.trim() : null;
  } catch {
    return null;
  }
}
