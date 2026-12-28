import { describe, expect, it } from "vitest";
import { createOpenTitleFilter, type Channel, type Source } from "@shared/channels/channel";
import {
  buildChannelEpisodeRows,
  type ChannelEpisodeListInput,
} from "@shared/episodes/channel-episode-list";
import type { SourceEpisode } from "@shared/episodes/episode";
import type { RememberedEpisode } from "@shared/episodes/remembered-episode";

const NOW = new Date("2026-12-20T10:00:00.000Z");

function createSource(id: string, kindId: Source["kindId"], changes: Partial<Source> = {}): Source {
  return {
    id,
    kindId,
    link: `https://example.com/${id}`,
    name: "The Show",
    pictureUrl: null,
    locator: {},
    titleFilter: createOpenTitleFilter(),
    minimumLengthMinutes: null,
    maximumLengthMinutes: null,
    options: {},
    ...changes,
  };
}

function createChannel(sources: Source[], changes: Partial<Channel> = {}): Channel {
  return {
    id: "channel-1",
    name: "News",
    tagName: "",
    relevanceDays: 2,
    minimumLengthMinutes: null,
    maximumLengthMinutes: null,
    isDownloadedAutomatically: false,
    mp3LibraryIds: [],
    addedAt: "2026-12-01T00:00:00.000Z",
    sources,
    ...changes,
  };
}

function createEpisode(id: string, changes: Partial<SourceEpisode> = {}): SourceEpisode {
  return {
    id,
    title: `Episode ${id}`,
    publishedAt: "2026-12-19T06:00:00.000Z",
    isPublishedAtApproximate: false,
    lengthSeconds: 1800,
    sizeBytes: null,
    mediaUrl: null,
    pageUrl: null,
    form: "regular",
    foundAt: null,
    ...changes,
  };
}

function createRemembered(
  key: string,
  changes: Partial<RememberedEpisode> = {},
): RememberedEpisode {
  return {
    key,
    state: "downloaded",
    channelId: "channel-1",
    title: "",
    publishedAt: null,
    isPublishedAtApproximate: false,
    lengthSeconds: null,
    rememberedAt: "2026-12-19T12:00:00.000Z",
    ...changes,
  };
}

function buildRows(
  channel: Channel,
  lists: Record<string, SourceEpisode[]>,
  rememberedEpisodes: RememberedEpisode[] = [],
) {
  const input: ChannelEpisodeListInput = {
    channel,
    episodesBySourceId: new Map(Object.entries(lists)),
    rememberedEpisodes,
    convertedSoundQuality: { bitrateKilobitsPerSecond: 64 },
    now: NOW,
  };
  return buildChannelEpisodeRows(input);
}

const feed = createSource("feed", "podcastFeed");
const youtube = createSource("youtube", "youtube");

describe("buildChannelEpisodeRows", () => {
  it("lists a source's episodes newest first, each with its mark", () => {
    const rows = buildRows(createChannel([feed]), {
      feed: [
        createEpisode("old", { publishedAt: "2026-12-10T06:00:00.000Z" }),
        createEpisode("fresh", { publishedAt: "2026-12-19T06:00:00.000Z" }),
      ],
    });
    expect(rows.map((row) => [row.episode.key, row.episode.mark])).toEqual([
      ["podcast:fresh", "new"],
      ["podcast:old", "older"],
    ]);
  });

  it("leaves out what the source's title filter or the channel's length filter doesn't pass", () => {
    const filteredFeed = createSource("feed", "podcastFeed", {
      titleFilter: { ...createOpenTitleFilter(), includedTerms: ["briefing"] },
    });
    const rows = buildRows(createChannel([filteredFeed], { minimumLengthMinutes: 10 }), {
      feed: [
        createEpisode("a", { title: "Morning briefing" }),
        createEpisode("b", { title: "A long interview" }),
        createEpisode("c", { title: "Briefing in brief", lengthSeconds: 120 }),
        createEpisode("d", { title: "Briefing of unknown length", lengthSeconds: null }),
      ],
    });
    expect(rows.map((row) => row.episode.key).sort()).toEqual(["podcast:a", "podcast:d"]);
  });

  it("joins entries of the same id under different titles", () => {
    const kolel = createSource("kolel", "kolel");
    const atDay = (day: number) => ({ publishedAt: `2026-12-${day}T12:00:00.000Z` });
    const rows = buildRows(createChannel([youtube, kolel]), {
      youtube: [
        createEpisode("video-1", { title: "Why modern life is hard", ...atDay(10) }),
        createEpisode("video-2", { title: "The new book", ...atDay(13) }),
      ],
      kolel: [
        createEpisode("video-1", { title: "Is it more fun?", ...atDay(10) }),
        createEpisode("kolel-7", { title: "Only here", lengthSeconds: 900, ...atDay(16) }),
      ],
    });
    expect(rows.map((row) => [row.episode.key, row.episode.sourceIds])).toEqual([
      ["youtube:kolel-7", ["kolel"]],
      ["youtube:video-2", ["youtube"]],
      ["youtube:video-1", ["youtube", "kolel"]],
    ]);
    expect(rows[2]?.episode.title).toBe("Why modern life is hard");
  });

  it("shows an episode found on two sources once, taken from the first source in the order", () => {
    const feedEpisode = createEpisode("guid-1", {
      title: "The Big Interview",
      publishedAt: "2026-12-19T06:00:00.000Z",
      lengthSeconds: 3000,
      sizeBytes: 48_000_000,
    });
    const youtubeEpisode = createEpisode("video-1", {
      title: "THE BIG INTERVIEW",
      publishedAt: "2026-12-19T00:00:00.000Z",
      isPublishedAtApproximate: true,
      lengthSeconds: 2960,
    });
    const lists = { feed: [feedEpisode], youtube: [youtubeEpisode] };

    const feedFirst = buildRows(createChannel([feed, youtube]), lists);
    expect(feedFirst).toHaveLength(1);
    expect(feedFirst[0]?.episode).toMatchObject({
      key: "podcast:guid-1",
      title: "The Big Interview",
      sourceIds: ["feed", "youtube"],
      estimatedSizeBytes: 48_000_000,
      isPublishedAtApproximate: false,
    });

    const youtubeFirst = buildRows(createChannel([youtube, feed]), lists);
    expect(youtubeFirst).toHaveLength(1);
    expect(youtubeFirst[0]?.episode).toMatchObject({
      key: "youtube:video-1",
      title: "THE BIG INTERVIEW",
      sourceIds: ["youtube", "feed"],
      // The exact time the feed gives, and the converted sound's size
      publishedAt: "2026-12-19T06:00:00.000Z",
      isPublishedAtApproximate: false,
      estimatedSizeBytes: 2960 * 8000,
    });
  });

  it("keeps different shows of one channel apart", () => {
    const otherFeed = createSource("other", "podcastFeed", { name: "Another Show" });
    const rows = buildRows(createChannel([feed, otherFeed]), {
      feed: [createEpisode("a", { title: "Sleep and focus" })],
      other: [createEpisode("b", { title: "Strength and protein" })],
    });
    expect(rows).toHaveLength(2);
  });

  it("marks a downloaded or hidden episode by its key, whichever of its sources it was taken from", () => {
    const lists = {
      feed: [createEpisode("guid-1", { title: "The Big Interview", lengthSeconds: 3000 })],
      youtube: [createEpisode("video-1", { title: "The Big Interview", lengthSeconds: 2990 })],
    };
    const downloadedFromYoutube = buildRows(createChannel([feed, youtube]), lists, [
      createRemembered("youtube:video-1"),
    ]);
    expect(downloadedFromYoutube[0]?.episode.mark).toBe("downloaded");

    const hidden = buildRows(createChannel([feed, youtube]), lists, [
      createRemembered("podcast:guid-1", { state: "hidden" }),
    ]);
    expect(hidden[0]?.episode.mark).toBe("hidden");
  });

  it("knows an episode remembered from a source that no longer lists it, by title, time, and length", () => {
    const rows = buildRows(
      createChannel([feed]),
      { feed: [createEpisode("guid-1", { title: "The Big Interview", lengthSeconds: 3000 })] },
      [
        createRemembered("youtube:video-1", {
          title: "THE BIG INTERVIEW",
          publishedAt: "2026-12-19T01:00:00.000Z",
          lengthSeconds: 2980,
        }),
      ],
    );
    expect(rows[0]?.episode.mark).toBe("downloaded");
  });

  it("doesn't take another channel's remembered episode for this one's by its title", () => {
    const rows = buildRows(
      createChannel([feed]),
      { feed: [createEpisode("guid-1", { title: "The Big Interview", lengthSeconds: 3000 })] },
      [
        createRemembered("youtube:video-1", {
          channelId: "another-channel",
          title: "The Big Interview",
          publishedAt: "2026-12-19T01:00:00.000Z",
          lengthSeconds: 3000,
        }),
      ],
    );
    expect(rows[0]?.episode.mark).toBe("new");
  });

  it("keeps a daily show's next episode new when yesterday's, under the same title, was downloaded", () => {
    const yesterday = createEpisode("mon", {
      title: "Morning briefing",
      publishedAt: "2026-12-18T12:00:00.000Z",
    });
    const today = createEpisode("tue", {
      title: "Morning briefing",
      publishedAt: "2026-12-19T12:00:00.000Z",
    });
    const rows = buildRows(createChannel([feed]), { feed: [today, yesterday] }, [
      createRemembered("podcast:mon", {
        title: "Morning briefing",
        publishedAt: yesterday.publishedAt,
        lengthSeconds: 1800,
      }),
    ]);
    expect(rows.map((row) => [row.episode.key, row.episode.mark])).toEqual([
      ["podcast:tue", "new"],
      ["podcast:mon", "downloaded"],
    ]);
  });

  it("counts an episode without a stated time from when a check found it", () => {
    const rows = buildRows(createChannel([youtube]), {
      youtube: [
        createEpisode("found", { publishedAt: null, foundAt: "2026-12-19T20:00:00.000Z" }),
        createEpisode("listed-at-first", { publishedAt: null, foundAt: null }),
      ],
    });
    expect(rows.map((row) => [row.episode.key, row.episode.mark])).toEqual([
      ["youtube:found", "new"],
      ["youtube:listed-at-first", "older"],
    ]);
  });
});
