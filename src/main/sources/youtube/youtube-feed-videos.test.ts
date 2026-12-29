import { describe, expect, it } from "vitest";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { applyExactTimes, readLatestVideosFeed } from "./youtube-feed-videos";

/** The title of every entry that `createEntryXml` makes. */
const ENTRY_TITLE = '"זאת המדינה שלי" - מה\'s next & more';

/** Makes a feed as YouTube writes it, of the given entries. */
function createFeedXml(entriesXml: string): string {
  return `\uFEFF<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/" xmlns="http://www.w3.org/2005/Atom">
 <id>yt:channel:1rREwCkxnNerva93iAmrdQ</id>
 <yt:channelId>1rREwCkxnNerva93iAmrdQ</yt:channelId>
 <title>גדי טאוב: שומר סף</title>
 <published>2020-05-06T05:51:21+00:00</published>
 ${entriesXml}
</feed>`;
}

function createEntryXml(videoId: string, publishedText: string | null): string {
  return `<entry>
  <id>yt:video:${videoId}</id>
  <yt:videoId>${videoId}</yt:videoId>
  <title>&quot;זאת המדינה שלי&quot; - מה&#39;s next &amp; more</title>
  ${publishedText === null ? "" : `<published>${publishedText}</published>`}
  <updated>2026-12-19T21:57:01+00:00</updated>
  <media:group><media:title>x</media:title></media:group>
 </entry>`;
}

function episodeOf(id: string, publishedAt: string | null, isApproximate = false): ListedEpisode {
  return {
    id,
    title: `Video ${id}`,
    publishedAt,
    isPublishedAtApproximate: isApproximate,
    lengthSeconds: null,
    sizeBytes: null,
    mediaUrl: null,
    pageUrl: null,
    form: "regular",
  };
}

describe("readLatestVideosFeed", () => {
  it("reads each video's time and title, by the video's id", () => {
    const feedXml = createFeedXml(
      createEntryXml("AkA1m6kS_zU", "2026-12-19T19:37:39+00:00") +
        createEntryXml("aD4orbi1dlo", "2026-12-18T22:05:00+02:00"),
    );

    expect([...readLatestVideosFeed(feedXml)]).toEqual([
      ["AkA1m6kS_zU", { publishedAt: "2026-12-19T19:37:39.000Z", title: ENTRY_TITLE }],
      ["aD4orbi1dlo", { publishedAt: "2026-12-18T20:05:00.000Z", title: ENTRY_TITLE }],
    ]);
  });

  it("reads a feed of one video", () => {
    const feedXml = createFeedXml(createEntryXml("jNQXAC9IVRw", "2005-04-24T03:31:52+00:00"));

    expect([...readLatestVideosFeed(feedXml)]).toEqual([
      ["jNQXAC9IVRw", { publishedAt: "2005-04-24T03:31:52.000Z", title: ENTRY_TITLE }],
    ]);
  });

  it("keeps an id made of digits as text", () => {
    const feedXml = createFeedXml(createEntryXml("12345678901", "2026-12-19T19:37:39+00:00"));

    expect([...readLatestVideosFeed(feedXml).keys()]).toEqual(["12345678901"]);
  });

  it("gives no time for an entry without one that can be read", () => {
    const feedXml = createFeedXml(
      createEntryXml("AkA1m6kS_zU", null) +
        createEntryXml("aD4orbi1dlo", "some day") +
        createEntryXml("o2IxgkQ2HzE", "2026-12-18T16:00:00+00:00"),
    );

    const times = [...readLatestVideosFeed(feedXml).values()].map((video) => video.publishedAt);
    expect(times).toEqual([null, null, "2026-12-18T16:00:00.000Z"]);
  });

  it("gives nothing for a feed without videos or a text that is no feed", () => {
    expect(readLatestVideosFeed(createFeedXml("")).size).toBe(0);
    expect(readLatestVideosFeed("<html><body>Not found</body></html>").size).toBe(0);
    expect(readLatestVideosFeed("").size).toBe(0);
  });
});

describe("applyExactTimes", () => {
  it("gives the episodes that have an exact time that time, and leaves the others", () => {
    const rough = episodeOf("a", "2026-12-18T00:00:00.000Z", true);
    const other = episodeOf("b", "2026-12-01T00:00:00.000Z", true);
    const undated = episodeOf("c", null);
    const feedVideos = new Map([
      ["a", { publishedAt: "2026-12-18T16:00:00.000Z", title: null }],
      ["b", { publishedAt: null, title: "Another title" }],
      ["c", { publishedAt: "2026-12-17T09:30:00.000Z", title: null }],
      ["not-listed", { publishedAt: "2026-12-16T00:00:00.000Z", title: null }],
    ]);

    const episodes = applyExactTimes([rough, other, undated], feedVideos);

    expect(episodes).toEqual([
      { ...rough, publishedAt: "2026-12-18T16:00:00.000Z", isPublishedAtApproximate: false },
      other,
      { ...undated, publishedAt: "2026-12-17T09:30:00.000Z" },
    ]);
    expect(episodes[1]).toBe(other);
  });
});
