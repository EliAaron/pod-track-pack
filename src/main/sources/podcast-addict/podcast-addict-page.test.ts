import { describe, expect, it } from "vitest";
import { readPodcastAddictFeedUrl } from "./podcast-addict-page";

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
