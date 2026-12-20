import { describe, expect, it } from "vitest";
import { readApplePodcastsLink } from "./apple-podcasts-links";

const SHOW_LINK = "https://podcasts.apple.com/us/podcast/the-ben-shapiro-show/id1047335260";

describe("readApplePodcastsLink", () => {
  it("reads a show's link", () => {
    expect(readApplePodcastsLink(SHOW_LINK)).toEqual({
      showId: "1047335260",
      episodeId: null,
      countryCode: "us",
      showLink: SHOW_LINK,
      link: SHOW_LINK,
    });
  });

  it("reads an episode's link, which names its show too", () => {
    const episodeLink =
      "https://podcasts.apple.com/us/podcast/ep-2570-epstein-fallout-its-only-getting-worse-from-here/id1047335260?i=1000808256157";

    expect(readApplePodcastsLink(episodeLink)).toEqual({
      showId: "1047335260",
      episodeId: "1000808256157",
      countryCode: "us",
      showLink:
        "https://podcasts.apple.com/us/podcast/ep-2570-epstein-fallout-its-only-getting-worse-from-here/id1047335260",
      link: episodeLink,
    });
  });

  it("keeps a Hebrew name as the link writes it", () => {
    const hebrewLink =
      "https://podcasts.apple.com/us/podcast/%D7%92%D7%93%D7%99-%D7%98%D7%90%D7%95%D7%91-%D7%A9%D7%95%D7%9E%D7%A8-%D7%A1%D7%A3/id1513036842";

    expect(readApplePodcastsLink(hebrewLink)).toMatchObject({
      showId: "1513036842",
      link: hebrewLink,
    });
  });

  it("reads a link without a country or a name", () => {
    expect(readApplePodcastsLink("https://podcasts.apple.com/podcast/id1513036842")).toEqual({
      showId: "1513036842",
      episodeId: null,
      countryCode: null,
      showLink: "https://podcasts.apple.com/podcast/id1513036842",
      link: "https://podcasts.apple.com/podcast/id1513036842",
    });
  });

  it("tidies the link: the store's older address, capitals, a closing slash, other values", () => {
    expect(
      readApplePodcastsLink(
        "http://ITUNES.apple.com/IL/podcast/the-ben-shapiro-show/id1047335260/?uo=4&mt=2",
      )?.link,
    ).toBe("https://podcasts.apple.com/il/podcast/the-ben-shapiro-show/id1047335260");
    expect(readApplePodcastsLink(`${SHOW_LINK}?uo=4&i=1000808256157&l=he`)?.link).toBe(
      `${SHOW_LINK}?i=1000808256157`,
    );
  });

  it("takes a link whose episode number is no number as its show's", () => {
    expect(readApplePodcastsLink(`${SHOW_LINK}?i=latest`)).toMatchObject({
      episodeId: null,
      link: SHOW_LINK,
    });
  });

  it("returns null for other links", () => {
    const otherLinks = [
      "https://podcasts.apple.com/us/browse",
      "https://podcasts.apple.com/us/channel/the-daily-wire/id6442461103",
      "https://music.apple.com/us/album/some-album/id1047335260",
      "https://example.com/us/podcast/the-ben-shapiro-show/id1047335260",
      "podcasts.apple.com/us/podcast/the-ben-shapiro-show/id1047335260",
      "not a link",
      "",
    ];
    for (const link of otherLinks) {
      expect(readApplePodcastsLink(link)).toBeNull();
    }
  });
});
