import { PlainFailure } from "../../failures/plain-failure";
import { fetchWebText } from "../../network/web-requests";
import {
  createFeedBackedKind,
  type FoundShowFeed,
  type ShowFeedFinder,
} from "../podcast-feed/feed-backed-kind";
import type { SourceKind } from "../source-kind";
import { readPodcastAddictLink } from "./podcast-addict-links";
import { readPodcastAddictFeedUrl } from "./podcast-addict-page";

/**
 * Podcast Addict as a way to a show's feed: the show's page names the feed's address. An episode's link
 * carries the address of the episode's sound file and its show's number, so it leads to the same page and
 * tells the episode by its sound file.
 */
const podcastAddictFeedFinder: ShowFeedFinder = {
  recognize(link) {
    const podcastAddictLink = readPodcastAddictLink(link);
    return podcastAddictLink
      ? { link: podcastAddictLink.link, isOfOneItem: podcastAddictLink.episodeMediaUrl !== null }
      : null;
  },

  async findFeed(link, signal): Promise<FoundShowFeed> {
    const podcastAddictLink = readPodcastAddictLink(link);
    if (!podcastAddictLink) {
      throw new PlainFailure("This is not a Podcast Addict link.");
    }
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
};

/** Creates the kind of source that is a show on Podcast Addict, read through its podcast feed. */
export function createPodcastAddictKind(): SourceKind {
  return createFeedBackedKind("podcastAddict", podcastAddictFeedFinder);
}
