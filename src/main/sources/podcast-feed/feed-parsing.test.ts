import { describe, expect, it } from "vitest";
import { PlainFailure } from "../../failures/plain-failure";
import { parsePodcastFeed } from "./feed-parsing";

const FEED_URL = "https://feeds.example.com/show";

/** Wraps entries in a feed as podcast hosts write it. */
function createFeedXml(entriesXml: string, showXml = "<title>The Show</title>"): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    ${showXml}
    <description>What the show is about</description>
    ${entriesXml}
  </channel>
</rss>`;
}

const FULL_ENTRY_XML = `
<item>
  <title><![CDATA[Ep. 2570 - Don't &amp; Won't:
     The Fallout]]></title>
  <description><![CDATA[<p>Long notes, with a <a href="https://example.com/?a=1&b=2">link</a></p>]]></description>
  <content:encoded><![CDATA[<p>Long notes again</p>]]></content:encoded>
  <itunes:summary>Long notes once more</itunes:summary>
  <pubDate>Fri, 18 Dec 2026 17:44:00 -0000</pubDate>
  <guid isPermaLink="false"><![CDATA[b2abfb70-fb0a-11f1-aea0-07c09ea0c889]]></guid>
  <link>https://example.com/episodes/2570</link>
  <itunes:duration>1:06:51</itunes:duration>
  <enclosure url="https://traffic.example.com/BVDWV2893436443.mp3?updated=1766079840" length="72004123" type="audio/mpeg"/>
</item>`;

describe("parsePodcastFeed", () => {
  it("reads an entry's id, title, time, length, size, and addresses", () => {
    const feed = parsePodcastFeed(createFeedXml(FULL_ENTRY_XML), FEED_URL);

    expect(feed.episodes).toEqual([
      {
        id: "b2abfb70-fb0a-11f1-aea0-07c09ea0c889",
        title: "Ep. 2570 - Don't &amp; Won't: The Fallout",
        publishedAt: "2026-12-18T17:44:00.000Z",
        isPublishedAtApproximate: false,
        lengthSeconds: 4011,
        sizeBytes: 72004123,
        mediaUrl: "https://traffic.example.com/BVDWV2893436443.mp3?updated=1766079840",
        pageUrl: "https://example.com/episodes/2570",
        form: "regular",
      },
    ]);
  });

  it("reads the show's name and its podcast picture", () => {
    const showXml = `
      <title>
        גדי טאוב | שומר סף
      </title>
      <image><url>https://example.com/feed-picture.jpg</url><title>x</title></image>
      <itunes:image href="https://example.com/podcast-picture.jpg"/>`;

    const feed = parsePodcastFeed(createFeedXml(FULL_ENTRY_XML, showXml), FEED_URL);

    expect(feed.name).toBe("גדי טאוב | שומר סף");
    expect(feed.pictureUrl).toBe("https://example.com/podcast-picture.jpg");
  });

  it("uses the feed's own picture when it has no podcast picture, and none when it has neither", () => {
    const showXml = `<title>The Show</title><image><url>https://example.com/feed-picture.jpg</url></image>`;

    expect(parsePodcastFeed(createFeedXml(FULL_ENTRY_XML, showXml), FEED_URL).pictureUrl).toBe(
      "https://example.com/feed-picture.jpg",
    );
    expect(parsePodcastFeed(createFeedXml(FULL_ENTRY_XML), FEED_URL).pictureUrl).toBeNull();
  });

  it("reads text written with entities, and Hebrew", () => {
    const entryXml = `
      <item>
        <title>Q&amp;A: it&apos;s &quot;on&quot; &#8211; קצר: האנטישמיות החדשה</title>
        <guid>episode-guid-000001</guid>
        <enclosure url="https://example.com/a.mp3" length="100" type="audio/mpeg"/>
      </item>`;

    expect(parsePodcastFeed(createFeedXml(entryXml), FEED_URL).episodes[0]?.title).toBe(
      'Q&A: it\'s "on" – קצר: האנטישמיות החדשה',
    );
  });

  it("leaves what an entry doesn't state as not known", () => {
    const entryXml = `
      <item>
        <title>Bare</title>
        <enclosure url="https://example.com/bare.mp3?token=1" length="0" type="audio/mpeg"/>
      </item>`;

    expect(parsePodcastFeed(createFeedXml(entryXml), FEED_URL).episodes[0]).toEqual({
      id: "https://example.com/bare.mp3",
      title: "Bare",
      publishedAt: null,
      isPublishedAtApproximate: false,
      lengthSeconds: null,
      sizeBytes: null,
      mediaUrl: "https://example.com/bare.mp3?token=1",
      pageUrl: null,
      form: "regular",
    });
  });

  it("keeps an id made of digits as text, with the feed's place before a short one", () => {
    const entryXml = `
      <item>
        <title>Numbered</title>
        <guid>0042</guid>
        <enclosure url="https://example.com/42.mp3" type="audio/mpeg"/>
      </item>`;

    expect(parsePodcastFeed(createFeedXml(entryXml), FEED_URL).episodes[0]?.id).toBe(
      "feeds.example.com/show#0042",
    );
  });

  it("leaves out entries without a sound file", () => {
    const entriesXml = `
      <item><title>A post</title><guid>post-guid-0000001</guid><pubDate>Sat, 19 Dec 2026 10:00:00 GMT</pubDate></item>
      <item><title>No address</title><guid>post-guid-0000002</guid><enclosure url="" type="audio/mpeg"/></item>
      ${FULL_ENTRY_XML}`;

    const feed = parsePodcastFeed(createFeedXml(entriesXml), FEED_URL);

    expect(feed.episodes.map((episode) => episode.id)).toEqual([
      "b2abfb70-fb0a-11f1-aea0-07c09ea0c889",
    ]);
  });

  it("takes the enclosure stated as sound when an entry has several", () => {
    const entryXml = `
      <item>
        <title>Two files</title>
        <guid>two-files-guid-01</guid>
        <enclosure url="https://example.com/film.mp4" length="900" type="video/mp4"/>
        <enclosure url="https://example.com/sound.mp3" length="300" type="audio/mpeg"/>
      </item>`;

    const episode = parsePodcastFeed(createFeedXml(entryXml), FEED_URL).episodes[0];

    expect(episode?.mediaUrl).toBe("https://example.com/sound.mp3");
    expect(episode?.sizeBytes).toBe(300);
  });

  it("takes an enclosure that states no type", () => {
    const entryXml = `
      <item>
        <title>No type</title>
        <guid>no-type-guid-0001</guid>
        <enclosure url="https://example.com/sound.m4a"/>
      </item>`;

    expect(parsePodcastFeed(createFeedXml(entryXml), FEED_URL).episodes[0]?.mediaUrl).toBe(
      "https://example.com/sound.m4a",
    );
  });

  it("orders the episodes latest first, those without a time last", () => {
    const createEntryXml = (name: string, dateText: string | null) => `
      <item>
        <title>${name}</title>
        <guid>guid-of-entry-${name}</guid>
        ${dateText === null ? "" : `<pubDate>${dateText}</pubDate>`}
        <enclosure url="https://example.com/${name}.mp3" type="audio/mpeg"/>
      </item>`;
    const entriesXml = [
      createEntryXml("undated", null),
      createEntryXml("oldest", "Thu, 17 Dec 2026 10:00:00 GMT"),
      createEntryXml("newest", "Sat, 19 Dec 2026 10:00:00 GMT"),
      createEntryXml("middle", "Fri, 18 Dec 2026 10:00:00 GMT"),
    ].join("");

    const feed = parsePodcastFeed(createFeedXml(entriesXml), FEED_URL);

    expect(feed.episodes.map((episode) => episode.title)).toEqual([
      "newest",
      "middle",
      "oldest",
      "undated",
    ]);
  });

  it("leaves out an entry that repeats an earlier entry's id", () => {
    const feed = parsePodcastFeed(createFeedXml(FULL_ENTRY_XML + FULL_ENTRY_XML), FEED_URL);

    expect(feed.episodes).toHaveLength(1);
  });

  it("fails plainly for a text that is not a podcast feed", () => {
    const notFeeds = [
      "<!DOCTYPE html><html><head><title>A page</title></head><body><p>Hello</p></body></html>",
      "",
      "just some words",
      '<?xml version="1.0"?><feed xmlns="http://www.w3.org/2005/Atom"><title>An Atom feed</title></feed>',
    ];
    for (const text of notFeeds) {
      expect(() => parsePodcastFeed(text, FEED_URL)).toThrow(
        new PlainFailure("This address is not a podcast feed."),
      );
    }
  });

  it("fails plainly for a feed without any sound file", () => {
    const entriesXml = "<item><title>A post</title><guid>post-guid-0000001</guid></item>";

    expect(() => parsePodcastFeed(createFeedXml(entriesXml), FEED_URL)).toThrow(
      new PlainFailure("This feed has no episodes with sound."),
    );
    expect(() => parsePodcastFeed(createFeedXml(""), FEED_URL)).toThrow(
      new PlainFailure("This feed has no episodes with sound."),
    );
  });
});
