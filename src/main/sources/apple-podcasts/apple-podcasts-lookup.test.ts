import { describe, expect, it } from "vitest";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { readLookupEpisodePages, readLookupFeedUrl } from "./apple-podcasts-lookup";

const FEED_URL = "https://feeds.megaphone.fm/israelupdate";

function episode(id: string, mediaUrl: string): ListedEpisode {
  return {
    id,
    title: `Episode ${id}`,
    publishedAt: null,
    isPublishedAtApproximate: false,
    lengthSeconds: null,
    sizeBytes: null,
    mediaUrl,
    pageUrl: null,
    form: "regular",
  };
}

const EPISODES = [
  episode("a3eddd3c-fe4e-11f1-9d46-efb76b612ae8", "https://traffic.megaphone.fm/TAB5815023496.mp3"),
  episode("60b71a96-fa3a-11f1-81cf-07d472b83933", "https://traffic.megaphone.fm/TAB5789658492.mp3"),
  episode("11111111-fa3a-11f1-81cf-07d472b83933", "https://traffic.megaphone.fm/TAB0000000001.mp3"),
];

const LOOKUP_ANSWER = {
  resultCount: 4,
  results: [
    {
      wrapperType: "track",
      kind: "podcast",
      feedUrl: FEED_URL,
      trackViewUrl: "https://podcasts.apple.com/us/podcast/israel-update/id1545953110?uo=4",
    },
    {
      wrapperType: "podcastEpisode",
      episodeGuid: "a3eddd3c-fe4e-11f1-9d46-efb76b612ae8",
      episodeUrl: "https://traffic.megaphone.fm/TAB5815023496.mp3?updated=1766444400",
      trackViewUrl:
        "https://podcasts.apple.com/us/podcast/rights-or-riots/id1545953110?i=1000808985802&uo=4",
    },
    {
      wrapperType: "podcastEpisode",
      episodeGuid: "another-id-than-the-feed-has",
      episodeUrl: "https://dts.podtrac.com/redirect.mp3/traffic.megaphone.fm/TAB5789658492.mp3",
      trackViewUrl:
        "https://podcasts.apple.com/us/podcast/anti-zionist-coalition/id1545953110?i=1000808000001&uo=4",
    },
    {
      wrapperType: "podcastEpisode",
      episodeGuid: "an-episode-the-feed-has-not",
      episodeUrl: "https://traffic.megaphone.fm/TAB9999999999.mp3",
      trackViewUrl: "https://podcasts.apple.com/us/podcast/gone/id1545953110?i=1000808000002&uo=4",
    },
  ],
};

describe("readLookupFeedUrl", () => {
  it("gives the feed's address of the show the lookup answers with", () => {
    expect(readLookupFeedUrl(LOOKUP_ANSWER)).toBe(FEED_URL);
  });

  it("gives none for an answer without a show, or of another shape", () => {
    expect(readLookupFeedUrl({ resultCount: 0, results: [] })).toBeNull();
    expect(readLookupFeedUrl("<html>")).toBeNull();
  });
});

describe("readLookupEpisodePages", () => {
  it("finds an episode by its id in the feed and gives its page in its tidy form", () => {
    const pages = readLookupEpisodePages(LOOKUP_ANSWER, EPISODES, FEED_URL);

    expect(pages.get("a3eddd3c-fe4e-11f1-9d46-efb76b612ae8")).toBe(
      "https://podcasts.apple.com/us/podcast/rights-or-riots/id1545953110?i=1000808985802",
    );
  });

  it("finds an episode with another id by its sound file", () => {
    const pages = readLookupEpisodePages(LOOKUP_ANSWER, EPISODES, FEED_URL);

    expect(pages.get("60b71a96-fa3a-11f1-81cf-07d472b83933")).toBe(
      "https://podcasts.apple.com/us/podcast/anti-zionist-coalition/id1545953110?i=1000808000001",
    );
  });

  it("leaves out the episodes the answer doesn't list, and the show itself", () => {
    const pages = readLookupEpisodePages(LOOKUP_ANSWER, EPISODES, FEED_URL);

    expect([...pages.keys()]).toHaveLength(2);
  });

  it("gives none for an answer of another shape", () => {
    expect(readLookupEpisodePages(null, EPISODES, FEED_URL).size).toBe(0);
  });
});
