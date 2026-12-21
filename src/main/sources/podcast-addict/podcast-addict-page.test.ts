import { describe, expect, it } from "vitest";
import { readPodcastAddictFeedUrl, readPodcastAddictPageEpisode } from "./podcast-addict-page";

describe("readPodcastAddictFeedUrl", () => {
  it("reads the feed's address from the page's description of the show", () => {
    const pageHtml = `<html><head><script type="application/ld+json">
      { "@type": "PodcastSeries", "name": "Israel Update", "webFeed": "https://feeds.megaphone.fm/israelupdate" }
      </script></head><body></body></html>`;

    expect(readPodcastAddictFeedUrl(pageHtml)).toBe("https://feeds.megaphone.fm/israelupdate");
  });

  it("reads it from the settings of the page's episode list when the description has none", () => {
    const pageHtml = `<script>var settings = {"podcastId":5048195,"podcastUrl":"https://feeds.megaphone.fm/israelupdate"};</script>`;

    expect(readPodcastAddictFeedUrl(pageHtml)).toBe("https://feeds.megaphone.fm/israelupdate");
  });

  it("reads an address written the JSON way", () => {
    const pageHtml = String.raw`{"webFeed": "https:\/\/feeds.example.com\/show?a=1\u0026b=2"}`;

    expect(readPodcastAddictFeedUrl(pageHtml)).toBe("https://feeds.example.com/show?a=1&b=2");
  });

  it("goes on to the next place when the first names no web address", () => {
    const pageHtml = `{"webFeed": ""} ... {"podcastUrl":"https://feeds.example.com/show"}`;

    expect(readPodcastAddictFeedUrl(pageHtml)).toBe("https://feeds.example.com/show");
  });

  it("returns null for a page that names no feed", () => {
    expect(readPodcastAddictFeedUrl("<html><body>Podcast not found</body></html>")).toBeNull();
    expect(readPodcastAddictFeedUrl('{"webFeed": "itpc://feeds.example.com/show"}')).toBeNull();
    expect(readPodcastAddictFeedUrl('{"webFeed": null}')).toBeNull();
  });
});

describe("readPodcastAddictPageEpisode", () => {
  it("reads the show's number and the sound file of the episode an episode's page shows", () => {
    const pageHtml = `<script id="episode-playlist-current" type="application/json">{"episodeId":"258798228","audioUrl":"https://traffic.megaphone.fm/BVDWV5415148341.mp3","podcastName":"The Matt Walsh Show","podcastId":"6029274"}</script>`;

    expect(readPodcastAddictPageEpisode(pageHtml)).toEqual({
      showId: "6029274",
      mediaUrl: "https://traffic.megaphone.fm/BVDWV5415148341.mp3",
    });
  });

  it("reads a show's number written as a number", () => {
    const pageHtml = `<script type="application/json" id="episode-playlist-current">{"audioUrl":"https://example.com/a.mp3","podcastId":42}</script>`;

    expect(readPodcastAddictPageEpisode(pageHtml)).toEqual({
      showId: "42",
      mediaUrl: "https://example.com/a.mp3",
    });
  });

  it("returns null when the page doesn't say, or says it in a broken way", () => {
    const pagesHtml = [
      "<html><body>Episode not found</body></html>",
      `<script id="episode-playlist-current" type="application/json">{"audioUrl":</script>`,
      `<script id="episode-playlist-current" type="application/json">{"podcastId":"42"}</script>`,
      `<script id="episode-playlist-current" type="application/json">{"audioUrl":"ftp://example.com/a.mp3","podcastId":"42"}</script>`,
      `<script id="episode-playlist-current" type="application/json">{"audioUrl":"https://example.com/a.mp3","podcastId":"abc"}</script>`,
      `<script id="episode-playlist-current" type="application/json">null</script>`,
    ];
    for (const pageHtml of pagesHtml) {
      expect(readPodcastAddictPageEpisode(pageHtml)).toBeNull();
    }
  });
});
