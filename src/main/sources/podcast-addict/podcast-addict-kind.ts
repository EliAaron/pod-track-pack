import { PlainFailure } from "../../failures/plain-failure";
import { fetchWebText } from "../../network/web-requests";
import {
  createFeedBackedKind,
  type FoundShowFeed,
  type ShowFeedFinder,
} from "../podcast-feed/feed-backed-kind";
import type { SourceKind } from "../source-kind";
import {
  createPodcastAddictEpisodeLink,
  readPodcastAddictEpisodePageLink,
  readPodcastAddictLink,
  type PodcastAddictLink,
} from "./podcast-addict-links";
import { readPodcastAddictFeedUrl, readPodcastAddictPageEpisode } from "./podcast-addict-page";

/**
 * Podcast Addict as a way to a show's feed: the show's page names the feed's address. An episode's link
 * carries the address of the episode's sound file and its show's number, so it leads to the same page and
 * tells the episode by its sound file. An episode's own page names both. The same kind of link, made from
 * an episode's sound file and its show's number, is the page of any episode of a show.
 */
const podcastAddictFeedFinder: ShowFeedFinder = {
  recognize(link) {
    const podcastAddictLink = readPodcastAddictLink(link);
    if (podcastAddictLink) {
      return {
        link: podcastAddictLink.link,
        isOfOneItem: podcastAddictLink.episodeMediaUrl !== null,
      };
    }
    const episodePageLink = readPodcastAddictEpisodePageLink(link);
    return episodePageLink === null ? null : { link: episodePageLink, isOfOneItem: true };
  },

  async findFeed(link, signal): Promise<FoundShowFeed> {
    const podcastAddictLink = readPodcastAddictLink(link) ?? (await readEpisodePage(link, signal));
    const showPage = await fetchWebText(podcastAddictLink.showLink, { signal });
    const feedUrl = readPodcastAddictFeedUrl(showPage.text);
    if (feedUrl === null) {
      throw new PlainFailure("Podcast Addict's page of this show names no feed.");
    }
    const { episodeMediaUrl } = podcastAddictLink;
    return {
      feedUrl,
      // The page's own address is the show's full link (a link by the show's number alone leads to it)
      showLink: readPodcastAddictLink(showPage.url)?.showLink ?? podcastAddictLink.showLink,
      linkedEpisode:
        episodeMediaUrl === null ? null : { guid: null, mediaUrl: episodeMediaUrl, title: null },
    };
  },

  findEpisodePages({ showLink, episodes }) {
    const showId = readPodcastAddictLink(showLink)?.showId;
    const pageUrlsById = new Map<string, string>();
    for (const { id, mediaUrl } of episodes) {
      if (showId !== undefined && mediaUrl !== null) {
        pageUrlsById.set(id, createPodcastAddictEpisodeLink(showId, mediaUrl).link);
      }
    }
    return Promise.resolve(pageUrlsById);
  },
};

/** Reads which episode, of which show, an episode's own Podcast Addict page shows. */
async function readEpisodePage(link: string, signal: AbortSignal): Promise<PodcastAddictLink> {
  const episodePageLink = readPodcastAddictEpisodePageLink(link);
  if (episodePageLink === null) {
    throw new PlainFailure("This is not a Podcast Addict link.");
  }
  const episodePage = await fetchWebText(episodePageLink, { signal });
  const pageEpisode = readPodcastAddictPageEpisode(episodePage.text);
  if (pageEpisode === null) {
    throw new PlainFailure("Podcast Addict's page of this episode names no sound file.");
  }
  return createPodcastAddictEpisodeLink(pageEpisode.showId, pageEpisode.mediaUrl);
}

/** Creates the kind of source that is a show on Podcast Addict, read through its podcast feed. */
export function createPodcastAddictKind(): SourceKind {
  return createFeedBackedKind("podcastAddict", podcastAddictFeedFinder);
}
