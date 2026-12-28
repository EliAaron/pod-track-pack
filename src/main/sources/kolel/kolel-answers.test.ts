/* eslint-disable @typescript-eslint/naming-convention -- Kolel's own names */

import { describe, expect, it } from "vitest";
import { readKolelChannel, readKolelVideo, readKolelVideoPage } from "./kolel-answers";

const CHANGED_REASON = "Kolel's site has changed. PodTrackPack needs an update to read it.";

/** A video as Kolel lists it: a copy from YouTube. */
const YOUTUBE_COPY = {
  id: 746425,
  channel_id: 1519,
  external_id: "b0clrXjtQZc",
  title: "למה יותר כיף להיות חילונים? | הרב גיא אלאלוף",
  publish_time: "2026-12-27T00:00:00.000Z",
  thumb_url: "https://vid.kolel.org/images/1519/8aeb.jpg",
  duration: 3555,
  platform: "youtube",
  video_url: "https://vid.kolel.org/videos/1519/b0clrXjtQZc-87a0.mp4",
  hidden: false,
  anonymous_hidden: false,
  size_in_byte: 163123806,
  deleted: false,
};

/** A video that was put on Kolel itself. */
const OWN_VIDEO = {
  ...YOUTUBE_COPY,
  id: 746556,
  external_id: "4019a40f8e6585570dcb805039b3f5",
  publish_time: "2026-12-28T16:56:13.472Z",
  platform: "internal",
};

const CHANNEL = { id: 1519, name: "הרב גיא אלאלוף", image: "https://example.com/rabbi.jpg" };

describe("readKolelVideoPage", () => {
  it("reads a copy from YouTube, known by its YouTube id", () => {
    expect(readKolelVideoPage({ videos: [YOUTUBE_COPY], total: 228 })).toEqual({
      episodes: [
        {
          id: "b0clrXjtQZc",
          title: "למה יותר כיף להיות חילונים? | הרב גיא אלאלוף",
          publishedAt: "2026-12-27T12:00:00.000Z",
          isPublishedAtApproximate: false,
          lengthSeconds: 3555,
          sizeBytes: null,
          mediaUrl: "https://vid.kolel.org/videos/1519/b0clrXjtQZc-87a0.mp4",
          pageUrl: "https://www.kolel.org/videos/746425",
          form: "regular",
        },
      ],
      listedCount: 1,
      totalCount: 228,
    });
  });

  it("gives a video of Kolel's own an id of its own, and its exact time", () => {
    const [episode] = readKolelVideoPage({ videos: [OWN_VIDEO], total: 1 }).episodes;
    expect(episode).toMatchObject({
      id: "kolel-746556",
      publishedAt: "2026-12-28T16:56:13.472Z",
    });
  });

  it("does without what Kolel doesn't state", () => {
    const video = { ...YOUTUBE_COPY, publish_time: null, duration: 0, external_id: undefined };
    expect(readKolelVideoPage({ videos: [video], total: 1 }).episodes[0]).toMatchObject({
      id: "kolel-746425",
      publishedAt: null,
      lengthSeconds: null,
    });
  });

  it("leaves out videos that aren't public, but counts them", () => {
    const page = readKolelVideoPage({
      videos: [
        YOUTUBE_COPY,
        { ...OWN_VIDEO, hidden: true },
        { ...OWN_VIDEO, anonymous_hidden: true },
        { ...OWN_VIDEO, deleted: true },
      ],
      total: 4,
    });
    expect(page.episodes).toHaveLength(1);
    expect(page.listedCount).toBe(4);
  });

  it("leaves out a single video that can't be read", () => {
    const page = readKolelVideoPage({ videos: [{ id: 1 }, YOUTUBE_COPY], total: 2 });
    expect(page.episodes.map((episode) => episode.id)).toEqual(["b0clrXjtQZc"]);
  });

  it("says that the site has changed when no video, or no list, can be read", () => {
    const renamedField = { ...YOUTUBE_COPY, video_url: undefined, file: "x" };
    expect(() => readKolelVideoPage({ videos: [renamedField], total: 1 })).toThrow(CHANGED_REASON);
    expect(() => readKolelVideoPage({ items: [] })).toThrow(CHANGED_REASON);
    expect(() => readKolelVideoPage([])).toThrow(CHANGED_REASON);
  });
});

describe("readKolelVideo", () => {
  it("reads a video with its channel, picture, and file size", () => {
    expect(readKolelVideo({ video: { ...YOUTUBE_COPY, channel: CHANNEL } })).toMatchObject({
      episode: { id: "b0clrXjtQZc" },
      channel: { id: "1519", name: "הרב גיא אלאלוף" },
      pictureUrl: "https://vid.kolel.org/images/1519/8aeb.jpg",
      fileSizeBytes: 163123806,
    });
  });
});

describe("readKolelChannel", () => {
  it("reads a channel, also one without a picture", () => {
    expect(readKolelChannel({ channels: CHANNEL })).toEqual({
      id: "1519",
      name: "הרב גיא אלאלוף",
      pictureUrl: "https://example.com/rabbi.jpg",
    });
    expect(readKolelChannel({ channels: { ...CHANNEL, image: null } }).pictureUrl).toBeNull();
  });

  it("says that the site has changed for any other answer", () => {
    expect(() => readKolelChannel({ channel: CHANNEL })).toThrow(CHANGED_REASON);
  });
});
