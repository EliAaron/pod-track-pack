import { describe, expect, it } from "vitest";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { findLinkedFeedEpisode, type LinkedEpisodeHint } from "./linked-feed-episode";

const FEED_URL = "https://feeds.example.com/show";

function createEpisode(id: string, title: string, mediaUrl: string): ListedEpisode {
  return {
    id,
    title,
    publishedAt: null,
    isPublishedAtApproximate: false,
    lengthSeconds: null,
    sizeBytes: null,
    mediaUrl,
    pageUrl: null,
    form: "regular",
  };
}

const FIRST = createEpisode(
  "b2abfb70-fb0a-11f1-aea0-07c09ea0c889",
  "Ep. 2570 - The Fallout",
  "https://www.podtrac.com/pts/redirect.mp3/traffic.megaphone.fm/BVDWV2893436443.mp3?updated=1766079840",
);
const SECOND = createEpisode(
  "feeds.example.com/show#42",
  "קצר: האנטישמיות החדשה",
  "https://traffic.megaphone.fm/BVDWV1111111111.mp3",
);
const EPISODES = [FIRST, SECOND];

const NO_HINT: LinkedEpisodeHint = { guid: null, mediaUrl: null, title: null };

describe("findLinkedFeedEpisode", () => {
  it("finds an episode by its guid", () => {
    const hint = { ...NO_HINT, guid: "b2abfb70-fb0a-11f1-aea0-07c09ea0c889" };

    expect(findLinkedFeedEpisode(EPISODES, hint, FEED_URL)).toBe(FIRST);
  });

  it("finds an episode by a short guid, which the feed's place stands before in its id", () => {
    expect(findLinkedFeedEpisode(EPISODES, { ...NO_HINT, guid: "42" }, FEED_URL)).toBe(SECOND);
  });

  it("finds an episode by its sound file's address, the query aside", () => {
    const hint = {
      ...NO_HINT,
      mediaUrl:
        "https://www.podtrac.com/pts/redirect.mp3/traffic.megaphone.fm/BVDWV2893436443.mp3?other=1",
    };

    expect(findLinkedFeedEpisode(EPISODES, hint, FEED_URL)).toBe(FIRST);
  });

  it("finds an episode by its sound file's name when the addresses before it differ", () => {
    const hint = { ...NO_HINT, mediaUrl: "https://traffic.megaphone.fm/bvdwv2893436443.mp3" };

    expect(findLinkedFeedEpisode(EPISODES, hint, FEED_URL)).toBe(FIRST);
  });

  it("finds an episode by its title, with spaces and upper and lower case aside", () => {
    expect(
      findLinkedFeedEpisode(EPISODES, { ...NO_HINT, title: " ep. 2570 -  the fallout" }, FEED_URL),
    ).toBe(FIRST);
    expect(
      findLinkedFeedEpisode(EPISODES, { ...NO_HINT, title: "קצר: האנטישמיות החדשה" }, FEED_URL),
    ).toBe(SECOND);
  });

  it("goes on to the next way when a guid is not in the feed", () => {
    const hint = {
      guid: "a-guid-of-another-feed",
      mediaUrl: null,
      title: "Ep. 2570 - The Fallout",
    };

    expect(findLinkedFeedEpisode(EPISODES, hint, FEED_URL)).toBe(FIRST);
  });

  it("finds none by a file name or a title that several episodes share", () => {
    const sameName = [
      createEpisode("first-episode-guid", "Update", "https://example.com/1/audio.mp3"),
      createEpisode("second-episode-guid", "Update", "https://example.com/2/audio.mp3"),
    ];
    const hint = { guid: null, mediaUrl: "https://cdn.example.com/audio.mp3", title: "Update" };

    expect(findLinkedFeedEpisode(sameName, hint, FEED_URL)).toBeNull();
  });

  it("finds none without a hint, or with one that fits no episode", () => {
    expect(findLinkedFeedEpisode(EPISODES, NO_HINT, FEED_URL)).toBeNull();
    expect(
      findLinkedFeedEpisode(
        EPISODES,
        { guid: "unknown-guid-0001", mediaUrl: "https://example.com/other.mp3", title: "Other" },
        FEED_URL,
      ),
    ).toBeNull();
  });
});
