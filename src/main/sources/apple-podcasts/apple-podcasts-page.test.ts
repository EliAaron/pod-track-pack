import { describe, expect, it } from "vitest";
import { readApplePodcastsPage } from "./apple-podcasts-page";

const SHOW_ID = "1047335260";
const EPISODE_ID = "1000808256157";
const FEED_URL = "https://rss.pdrl.fm/b32227/feeds.megaphone.fm/BVDWV5370667266";

const SHOW_OFFER = {
  title: "The Ben Shapiro Show",
  adamId: SHOW_ID,
  feedUrl: FEED_URL,
  storeUrl: "https://podcasts.apple.com/us/podcast/the-ben-shapiro-show/id1047335260",
};

const SUGGESTED_SHOW_OFFER = {
  title: "Another Show",
  adamId: "999",
  feedUrl: "https://feeds.example.com/another-show",
};

const EPISODE_OFFER = {
  contentId: EPISODE_ID,
  guid: "b2abfb70-fb0a-11f1-aea0-07c09ea0c889",
  storeUrl: `https://podcasts.apple.com/us/podcast/ep-2570-the-fallout/id1047335260?i=${EPISODE_ID}`,
  title: "Ep. 2570 - The Fallout",
  streamUrl: "https://www.podtrac.com/pts/redirect.mp3/traffic.megaphone.fm/BVDWV2893436443.mp3",
  showOffer: SHOW_OFFER,
};

const OTHER_EPISODE_OFFER = {
  guid: "another-episode-guid",
  storeUrl: "https://podcasts.apple.com/us/podcast/ep-2569/id1047335260?i=1000808000000",
  title: "Ep. 2569 - Before",
  streamUrl: "https://traffic.megaphone.fm/BVDWV0000000001.mp3",
};

/** Makes a page that carries its data as Apple's pages do. */
function createPageHtml(pageData: unknown): string {
  return `<!DOCTYPE html><html><head><title>A show</title></head><body>
<script type="application/json" id="serialized-server-data">${JSON.stringify(pageData)}</script>
<script>window.other = {"feedUrl":"https://feeds.example.com/not-in-the-data"}</script>
</body></html>`;
}

const PAGE_HTML = createPageHtml({
  data: [
    {
      data: {
        shelves: [
          { items: [{ suggestion: SUGGESTED_SHOW_OFFER }] },
          { items: [{ episodeOffer: OTHER_EPISODE_OFFER }, { episodeOffer: EPISODE_OFFER }] },
        ],
      },
    },
  ],
});

describe("readApplePodcastsPage", () => {
  it("finds the show's feed by the show's number, not the first feed the page names", () => {
    expect(readApplePodcastsPage(PAGE_HTML, SHOW_ID, null)).toEqual({
      feedUrl: FEED_URL,
      episode: null,
    });
  });

  it("finds a show whose number the page writes as a number", () => {
    const pageHtml = createPageHtml({ show: { ...SHOW_OFFER, adamId: Number(SHOW_ID) } });

    expect(readApplePodcastsPage(pageHtml, SHOW_ID, null).feedUrl).toBe(FEED_URL);
  });

  it("finds the asked-for episode by its number", () => {
    expect(readApplePodcastsPage(PAGE_HTML, SHOW_ID, EPISODE_ID).episode).toEqual({
      guid: "b2abfb70-fb0a-11f1-aea0-07c09ea0c889",
      mediaUrl: "https://www.podtrac.com/pts/redirect.mp3/traffic.megaphone.fm/BVDWV2893436443.mp3",
      title: "Ep. 2570 - The Fallout",
    });
  });

  it("tells of no episode when the page doesn't hold the asked-for one", () => {
    expect(readApplePodcastsPage(PAGE_HTML, SHOW_ID, "1234567890")).toEqual({
      feedUrl: FEED_URL,
      episode: null,
    });
  });

  it("gives what the page has of an episode that lacks a guid or a title", () => {
    const pageHtml = createPageHtml({
      episode: { storeUrl: EPISODE_OFFER.storeUrl, streamUrl: EPISODE_OFFER.streamUrl },
    });

    expect(readApplePodcastsPage(pageHtml, SHOW_ID, EPISODE_ID).episode).toEqual({
      guid: null,
      mediaUrl: EPISODE_OFFER.streamUrl,
      title: null,
    });
  });

  it("tells of no feed for a show that the page gives none for", () => {
    const pageHtml = createPageHtml({
      show: { title: "A paid show", adamId: SHOW_ID, feedUrl: null },
      suggestion: SUGGESTED_SHOW_OFFER,
    });

    expect(readApplePodcastsPage(pageHtml, SHOW_ID, null).feedUrl).toBeNull();
  });

  it("tells of nothing for a page without data that can be read", () => {
    const nothing = { feedUrl: null, episode: null };

    expect(
      readApplePodcastsPage("<html><body>Nothing here</body></html>", SHOW_ID, EPISODE_ID),
    ).toEqual(nothing);
    expect(
      readApplePodcastsPage(
        '<script type="application/json" id="serialized-server-data">{"data": [</script>',
        SHOW_ID,
        EPISODE_ID,
      ),
    ).toEqual(nothing);
  });
});
