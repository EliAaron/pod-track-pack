/** An Apple Podcasts link, read. */
export interface ApplePodcastsLink {
  /** The show's number, from "id1047335260". */
  showId: string;
  /** The episode's number (the link's "i"), for an episode's link; null for a show's. */
  episodeId: string | null;
  /** The store's country in the link, e.g. "us"; null when the link names none. */
  countryCode: string | null;
  /** The show's own link, in its tidy form. */
  showLink: string;
  /** The link itself in its tidy form: the show's, followed by the episode's number for an episode's. */
  link: string;
}

const APPLE_PODCASTS_HOSTS = new Set(["podcasts.apple.com", "itunes.apple.com"]);

/** A show's path: an optional country, "podcast", an optional name, and the show's number. */
const SHOW_PATH_PATTERN = /^\/(?:([a-z]{2})\/)?podcast\/(?:([^/]+)\/)?id(\d+)\/?$/i;

/** Reads an Apple Podcasts link of a show or of an episode; null for any other link. */
export function readApplePodcastsLink(link: string): ApplePodcastsLink | null {
  if (!URL.canParse(link)) {
    return null;
  }
  const address = new URL(link);
  const pathParts = SHOW_PATH_PATTERN.exec(address.pathname);
  if (!APPLE_PODCASTS_HOSTS.has(address.hostname.toLowerCase()) || !pathParts) {
    return null;
  }
  const [, countryCode, showName, showId = ""] = pathParts;
  const episodeNumber = address.searchParams.get("i") ?? "";
  const episodeId = /^\d+$/.test(episodeNumber) ? episodeNumber : null;
  const showLink =
    "https://podcasts.apple.com/" +
    (countryCode ? `${countryCode.toLowerCase()}/` : "") +
    "podcast/" +
    (showName ? `${showName}/` : "") +
    `id${showId}`;
  return {
    showId,
    episodeId,
    countryCode: countryCode?.toLowerCase() ?? null,
    showLink,
    link: episodeId === null ? showLink : `${showLink}?i=${episodeId}`,
  };
}
