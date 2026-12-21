import { describe, expect, it } from "vitest";
import { readPodcastAddictEpisodePageLink, readPodcastAddictLink } from "./podcast-addict-links";

describe("readPodcastAddictLink", () => {
  it("reads a show's link", () => {
    const showLink = "https://podcastaddict.com/podcast/the-ben-shapiro-show/6029380";

    expect(readPodcastAddictLink(showLink)).toEqual({
      showId: "6029380",
      showLink,
      episodeMediaUrl: null,
      link: showLink,
    });
  });

  it("reads a show's link without the show's name", () => {
    expect(readPodcastAddictLink("https://podcastaddict.com/podcast/5048195")).toEqual({
      showId: "5048195",
      showLink: "https://podcastaddict.com/podcast/5048195",
      episodeMediaUrl: null,
      link: "https://podcastaddict.com/podcast/5048195",
    });
  });

  it("tidies a show's link: capitals, the www start, a closing slash, a query", () => {
    expect(
      readPodcastAddictLink("http://WWW.PodcastAddict.com/podcast/israel-update/5048195/?lang=en")
        ?.link,
    ).toBe("https://podcastaddict.com/podcast/israel-update/5048195");
  });

  it("reads an episode's link, which carries its sound file's address and its show's number", () => {
    const episodeLink =
      "https://podcastaddict.com/episode/https%3A%2F%2Ftraffic.megaphone.fm%2FBVDWV2893436443.mp3%3Fupdated%3D1766079840&podcastId=6029380";

    expect(readPodcastAddictLink(episodeLink)).toEqual({
      showId: "6029380",
      showLink: "https://podcastaddict.com/podcast/6029380",
      episodeMediaUrl: "https://traffic.megaphone.fm/BVDWV2893436443.mp3?updated=1766079840",
      link: episodeLink,
    });
  });

  it("reads an episode's link whose show's number is given as a query", () => {
    expect(
      readPodcastAddictLink(
        "https://podcastaddict.com/episode/https%3A%2F%2Fexample.com%2Fa.mp3?podcastId=42",
      ),
    ).toMatchObject({ showId: "42", episodeMediaUrl: "https://example.com/a.mp3" });
  });

  it("returns null for an episode's link without a sound file's address or a show's number", () => {
    const brokenLinks = [
      "https://podcastaddict.com/episode/https%3A%2F%2Fexample.com%2Fa.mp3",
      "https://podcastaddict.com/episode/12345&podcastId=42",
      "https://podcastaddict.com/episode/%E0%A4%A&podcastId=42",
    ];
    for (const link of brokenLinks) {
      expect(readPodcastAddictLink(link)).toBeNull();
    }
  });

  it("returns null for other links", () => {
    const otherLinks = [
      "https://podcastaddict.com/",
      "https://podcastaddict.com/podcast/the-ben-shapiro-show",
      "https://podcastaddict.com/?podcastId=6029380",
      "https://example.com/podcast/the-ben-shapiro-show/6029380",
      "podcastaddict.com/podcast/5048195",
      "not a link",
    ];
    for (const link of otherLinks) {
      expect(readPodcastAddictLink(link)).toBeNull();
    }
  });
});

describe("readPodcastAddictEpisodePageLink", () => {
  it("reads and tidies the link of an episode's own page", () => {
    expect(
      readPodcastAddictEpisodePageLink(
        "http://www.PodcastAddict.com/the-matt-walsh-show/episode/258798228/?utm_source=x",
      ),
    ).toBe("https://podcastaddict.com/the-matt-walsh-show/episode/258798228");
  });

  it("returns null for other links", () => {
    const otherLinks = [
      "https://podcastaddict.com/podcast/the-matt-walsh-show/6029274",
      "https://podcastaddict.com/episode/https%3A%2F%2Fexample.com%2Fa.mp3&podcastId=42",
      "https://podcastaddict.com/the-matt-walsh-show/episode/",
      "https://podcastaddict.com/the-matt-walsh-show/episode/abc",
      "https://example.com/the-matt-walsh-show/episode/258798228",
      "not a link",
    ];
    for (const link of otherLinks) {
      expect(readPodcastAddictEpisodePageLink(link)).toBeNull();
    }
  });
});
