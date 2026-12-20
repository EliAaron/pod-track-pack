import { describe, expect, it } from "vitest";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { applyExactTimes, readLatestVideosFeed, sortLatestFirst } from "./youtube-episode-dates";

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
  <title>&quot;זאת המדינה שלי&quot;</title>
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
  it("reads the time each video came out, by the video's id", () => {
    const feedXml = createFeedXml(
      createEntryXml("AkA1m6kS_zU", "2026-12-19T19:37:39+00:00") +
        createEntryXml("aD4orbi1dlo", "2026-12-18T22:05:00+02:00"),
    );

    expect([...readLatestVideosFeed(feedXml)]).toEqual([
      ["AkA1m6kS_zU", "2026-12-19T19:37:39.000Z"],
      ["aD4orbi1dlo", "2026-12-18T20:05:00.000Z"],
    ]);
  });

  it("reads a feed of one video", () => {
    const feedXml = createFeedXml(createEntryXml("jNQXAC9IVRw", "2005-04-24T03:31:52+00:00"));

    expect([...readLatestVideosFeed(feedXml)]).toEqual([
      ["jNQXAC9IVRw", "2005-04-24T03:31:52.000Z"],
    ]);
  });

  it("keeps an id made of digits as text", () => {
    const feedXml = createFeedXml(createEntryXml("12345678901", "2026-12-19T19:37:39+00:00"));

    expect([...readLatestVideosFeed(feedXml).keys()]).toEqual(["12345678901"]);
  });

  it("passes over an entry without a time that can be read", () => {
    const feedXml = createFeedXml(
      createEntryXml("AkA1m6kS_zU", null) +
        createEntryXml("aD4orbi1dlo", "some day") +
        createEntryXml("o2IxgkQ2HzE", "2026-12-18T16:00:00+00:00"),
    );

    expect([...readLatestVideosFeed(feedXml).keys()]).toEqual(["o2IxgkQ2HzE"]);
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
    const exactTimes = new Map([
      ["a", "2026-12-18T16:00:00.000Z"],
      ["c", "2026-12-17T09:30:00.000Z"],
      ["not-listed", "2026-12-16T00:00:00.000Z"],
    ]);

    const episodes = applyExactTimes([rough, other, undated], exactTimes);

    expect(episodes).toEqual([
      { ...rough, publishedAt: "2026-12-18T16:00:00.000Z", isPublishedAtApproximate: false },
      other,
      { ...undated, publishedAt: "2026-12-17T09:30:00.000Z" },
    ]);
    expect(episodes[1]).toBe(other);
  });
});

describe("sortLatestFirst", () => {
  it("orders the episodes latest first, those without a time last", () => {
    const episodes = [
      episodeOf("undated", null),
      episodeOf("oldest", "2026-12-01T00:00:00.000Z"),
      episodeOf("newest", "2026-12-19T19:37:39.000Z"),
      episodeOf("middle", "2026-12-18T00:00:00.000Z"),
    ];

    expect(sortLatestFirst(episodes).map((episode) => episode.id)).toEqual([
      "newest",
      "middle",
      "oldest",
      "undated",
    ]);
  });

  it("keeps the given order among episodes of the same time, and among those without one", () => {
    const sameTime = "2026-12-18T00:00:00.000Z";
    const episodes = [
      episodeOf("undated-1", null),
      episodeOf("first", sameTime),
      episodeOf("undated-2", null),
      episodeOf("second", sameTime),
      episodeOf("third", sameTime),
    ];

    expect(sortLatestFirst(episodes).map((episode) => episode.id)).toEqual([
      "first",
      "second",
      "third",
      "undated-1",
      "undated-2",
    ]);
  });

  it("leaves the given list as it was", () => {
    const episodes = [
      episodeOf("old", "2026-12-01T00:00:00.000Z"),
      episodeOf("new", "2026-12-19T00:00:00.000Z"),
    ];

    sortLatestFirst(episodes);

    expect(episodes.map((episode) => episode.id)).toEqual(["old", "new"]);
  });
});
