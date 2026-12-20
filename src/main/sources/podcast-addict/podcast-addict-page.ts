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
