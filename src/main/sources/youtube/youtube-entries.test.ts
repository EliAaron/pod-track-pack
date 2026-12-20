import { describe, expect, it } from "vitest";
import { isUnfinishedBroadcast, readListEntry, readListFacts } from "./youtube-entries";

// yt-dlp's own names of fields that these tests set
const LIVE_STATUS = "live_status";
const CHANNEL_ID = "channel_id";

/** An entry as yt-dlp lists it in a channel's tab. */
const TAB_ENTRY = {
  title: "הם יגלו שיש גבול. משמורת משותפת 59 עם עירית לינור וגדי טאוב",
  duration: 4203,
  timestamp: 1797638400,
  [LIVE_STATUS]: null,
  availability: null,
  id: "o2IxgkQ2HzE",
  url: "https://www.youtube.com/watch?v=o2IxgkQ2HzE",
};

describe("readListEntry", () => {
  it("reads an entry as an episode of the list's form, its time a rough one", () => {
    expect(readListEntry(TAB_ENTRY, "regular")).toEqual({
      videoId: "o2IxgkQ2HzE",
      episode: {
        id: "o2IxgkQ2HzE",
        title: "הם יגלו שיש גבול. משמורת משותפת 59 עם עירית לינור וגדי טאוב",
        publishedAt: "2026-12-19T00:00:00.000Z",
        isPublishedAtApproximate: true,
        lengthSeconds: 4203,
        sizeBytes: null,
        mediaUrl: null,
        pageUrl: "https://www.youtube.com/watch?v=o2IxgkQ2HzE",
        form: "regular",
      },
    });
    expect(readListEntry(TAB_ENTRY, "liveBroadcast").episode?.form).toBe("liveBroadcast");
  });

  it("leaves the time and the length not known where the entry states none", () => {
    const shortEntry = {
      title: "A Short",
      id: "AkA1m6kS_zU",
      url: "https://www.youtube.com/shorts/AkA1m6kS_zU",
    };

    expect(readListEntry(shortEntry, "short").episode).toMatchObject({
      publishedAt: null,
      isPublishedAtApproximate: false,
      lengthSeconds: null,
      form: "short",
    });
    expect(
      readListEntry({ ...TAB_ENTRY, duration: 0 }, "regular").episode?.lengthSeconds,
    ).toBeNull();
  });

  it("rounds a length written with a fraction", () => {
    expect(readListEntry({ ...TAB_ENTRY, duration: 59.6 }, "regular").episode?.lengthSeconds).toBe(
      60,
    );
  });

  it("tells each entry's form from its own values in a list of mixed entries", () => {
    const shortEntry = { ...TAB_ENTRY, url: "https://www.youtube.com/shorts/o2IxgkQ2HzE" };
    const broadcastEntry = { ...TAB_ENTRY, [LIVE_STATUS]: "was_live" };

    expect(readListEntry(TAB_ENTRY, null).episode?.form).toBe("regular");
    expect(readListEntry(shortEntry, null).episode?.form).toBe("short");
    expect(readListEntry(broadcastEntry, null).episode?.form).toBe("liveBroadcast");
  });

  it("leaves out a broadcast that is not ready to be heard, but tells its id", () => {
    for (const liveStatus of ["is_live", "is_upcoming", "post_live"]) {
      expect(readListEntry({ ...TAB_ENTRY, [LIVE_STATUS]: liveStatus }, "liveBroadcast")).toEqual({
        videoId: "o2IxgkQ2HzE",
        episode: null,
      });
    }
  });

  it("leaves out a video that is gone, and one given only to an account", () => {
    for (const title of ["[Private video]", "[Deleted video]"]) {
      expect(readListEntry({ ...TAB_ENTRY, title }, null).episode).toBeNull();
    }
    for (const availability of ["subscriber_only", "premium_only", "needs_auth", "private"]) {
      expect(readListEntry({ ...TAB_ENTRY, availability }, "regular").episode).toBeNull();
    }
    expect(
      readListEntry({ ...TAB_ENTRY, availability: "public" }, "regular").episode,
    ).not.toBeNull();
    expect(readListEntry({ ...TAB_ENTRY, availability: "unlisted" }, null).episode).not.toBeNull();
  });

  it("gives nothing for an entry that can't be read", () => {
    expect(readListEntry({ title: "No id" }, "regular")).toEqual({ videoId: null, episode: null });
    expect(readListEntry("a text", "regular")).toEqual({ videoId: null, episode: null });
    expect(readListEntry(null, "regular")).toEqual({ videoId: null, episode: null });
    expect(readListEntry({ id: "o2IxgkQ2HzE" }, "regular")).toEqual({
      videoId: "o2IxgkQ2HzE",
      episode: null,
    });
  });
});

describe("isUnfinishedBroadcast", () => {
  it("is true for a broadcast still running, scheduled, or just ended", () => {
    expect(isUnfinishedBroadcast({ [LIVE_STATUS]: "is_live" })).toBe(true);
    expect(isUnfinishedBroadcast({ [LIVE_STATUS]: "is_upcoming" })).toBe(true);
    expect(isUnfinishedBroadcast({ [LIVE_STATUS]: "post_live" })).toBe(true);
  });

  it("is false for a finished broadcast and for a video that never was one", () => {
    expect(isUnfinishedBroadcast({ [LIVE_STATUS]: "was_live" })).toBe(false);
    expect(isUnfinishedBroadcast({ [LIVE_STATUS]: "not_live" })).toBe(false);
    expect(isUnfinishedBroadcast({ [LIVE_STATUS]: null })).toBe(false);
    expect(isUnfinishedBroadcast({})).toBe(false);
  });
});

describe("readListFacts", () => {
  const BANNER = {
    url: "https://example.com/banner.jpg",
    width: 2560,
    height: 424,
    id: "banner_uncropped",
  };
  const SMALL_PICTURE = {
    url: "https://example.com/avatar-176.jpg",
    width: 176,
    height: 176,
    id: "5",
  };
  const LARGE_PICTURE = {
    url: "https://example.com/avatar-900.jpg",
    width: 900,
    height: 900,
    id: "7",
  };
  const FULL_PICTURE = { url: "https://example.com/avatar-full.jpg", id: "avatar_uncropped" };

  it("reads a channel's tab: the channel's name and id, the tab's title, its entries", () => {
    const facts = readListFacts({
      id: "UC1rREwCkxnNerva93iAmrdQ",
      channel: "גדי טאוב: שומר סף",
      [CHANNEL_ID]: "UC1rREwCkxnNerva93iAmrdQ",
      title: "גדי טאוב: שומר סף - Videos",
      uploader: "another name",
      thumbnails: [BANNER, SMALL_PICTURE, FULL_PICTURE],
      entries: [TAB_ENTRY],
    });

    expect(facts).toEqual({
      channelName: "גדי טאוב: שומר סף",
      title: "גדי טאוב: שומר סף - Videos",
      channelId: "UC1rREwCkxnNerva93iAmrdQ",
      pictureUrl: "https://example.com/avatar-full.jpg",
      entries: [TAB_ENTRY],
    });
  });

  it("takes the uploader's name where the list names no channel", () => {
    expect(readListFacts({ uploader: "jawed" }).channelName).toBe("jawed");
  });

  it("takes the widest square picture when none is the channel's own at full size", () => {
    expect(readListFacts({ thumbnails: [BANNER, SMALL_PICTURE, LARGE_PICTURE] }).pictureUrl).toBe(
      "https://example.com/avatar-900.jpg",
    );
  });

  it("takes the widest picture when none is square", () => {
    const cover = { url: "https://example.com/cover.jpg", width: 336, height: 188 };
    const smallCover = { url: "https://example.com/small-cover.jpg", width: 168, height: 94 };

    expect(readListFacts({ thumbnails: [smallCover, cover] }).pictureUrl).toBe(
      "https://example.com/cover.jpg",
    );
  });

  it("gives what is missing as not known, and no entries", () => {
    const nothing = {
      channelName: null,
      title: null,
      channelId: null,
      pictureUrl: null,
      entries: [],
    };

    expect(readListFacts({})).toEqual(nothing);
    expect(readListFacts("a text")).toEqual(nothing);
    expect(readListFacts({ entries: "none", thumbnails: {} })).toEqual(nothing);
  });
});
