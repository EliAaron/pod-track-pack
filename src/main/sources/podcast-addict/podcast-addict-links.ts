/** A Podcast Addict link, read. */
export interface PodcastAddictLink {
  /** The show's number on Podcast Addict. */
  showId: string;
  /** The link of the show's page. */
  showLink: string;
  /** The address of the episode's sound file, which an episode's link carries; null for a show's link. */
  episodeMediaUrl: string | null;
  /** The link itself in its tidy form. */
  link: string;
}

const PODCAST_ADDICT_ORIGIN = "https://podcastaddict.com";

const PODCAST_ADDICT_HOSTS = new Set(["podcastaddict.com", "www.podcastaddict.com"]);

/** A show's path: "podcast", an optional name, and the show's number. */
const SHOW_PATH_PATTERN = /^\/podcast\/(?:([^/]+)\/)?(\d+)\/?$/i;

/**
 * An episode's path: "episode", the address of its sound file (encoded), and its show's number, written
 * after the address as "&podcastId=" (or "?podcastId=").
 */
const EPISODE_PATH_PATTERN = /^\/episode\/(.+?)[&?]podcastId=(\d+)/i;

/**
 * An episode's own page, as Podcast Addict's site opens it: its show's name and the episode's number,
 * e.g. "/the-matt-walsh-show/episode/258798228". The page names the show and the sound file.
 */
const EPISODE_PAGE_PATH_PATTERN = /^\/([^/]+)\/episode\/(\d+)\/?$/i;

/**
 * Reads the link of an episode's own page on Podcast Addict (see `EPISODE_PAGE_PATH_PATTERN`) and returns
 * it in its tidy form; null for any other link.
 */
export function readPodcastAddictEpisodePageLink(link: string): string | null {
  if (!URL.canParse(link)) {
    return null;
  }
  const address = new URL(link);
  const pathParts = EPISODE_PAGE_PATH_PATTERN.exec(address.pathname);
  if (!PODCAST_ADDICT_HOSTS.has(address.hostname.toLowerCase()) || !pathParts) {
    return null;
  }
  const [, showName = "", episodeNumber = ""] = pathParts;
  return `${PODCAST_ADDICT_ORIGIN}/${showName}/episode/${episodeNumber}`;
}

/** Reads a Podcast Addict link of a show or of an episode; null for any other link. */
export function readPodcastAddictLink(link: string): PodcastAddictLink | null {
  if (!URL.canParse(link)) {
    return null;
  }
  const address = new URL(link);
  if (!PODCAST_ADDICT_HOSTS.has(address.hostname.toLowerCase())) {
    return null;
  }
  return readShowLink(address.pathname) ?? readEpisodeLink(`${address.pathname}${address.search}`);
}

function readShowLink(path: string): PodcastAddictLink | null {
  const pathParts = SHOW_PATH_PATTERN.exec(path);
  if (!pathParts) {
    return null;
  }
  const [, showName, showId = ""] = pathParts;
  const showLink = `${PODCAST_ADDICT_ORIGIN}/podcast/${showName ? `${showName}/` : ""}${showId}`;
  return { showId, showLink, episodeMediaUrl: null, link: showLink };
}

function readEpisodeLink(pathAndQuery: string): PodcastAddictLink | null {
  const pathParts = EPISODE_PATH_PATTERN.exec(pathAndQuery);
  const episodeMediaUrl = decodeAddress(pathParts?.[1]);
  const showId = pathParts?.[2];
  if (episodeMediaUrl === null || showId === undefined) {
    return null;
  }
  return createPodcastAddictEpisodeLink(showId, episodeMediaUrl);
}

/** Makes the Podcast Addict link of an episode, known by its show's number and its sound file. */
export function createPodcastAddictEpisodeLink(
  showId: string,
  episodeMediaUrl: string,
): PodcastAddictLink {
  return {
    showId,
    showLink: `${PODCAST_ADDICT_ORIGIN}/podcast/${showId}`,
    episodeMediaUrl,
    link: `${PODCAST_ADDICT_ORIGIN}/episode/${encodeURIComponent(episodeMediaUrl)}&podcastId=${showId}`,
  };
}

/** Decodes an address carried inside a link; null when there is none or it is not a web address. */
function decodeAddress(encodedAddress: string | undefined): string | null {
  if (encodedAddress === undefined) {
    return null;
  }
  try {
    const address = decodeURIComponent(encodedAddress);
    return /^https?:\/\//i.test(address) ? address : null;
  } catch {
    return null;
  }
}
