import { describe, expect, it } from "vitest";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import { sortLatestFirst } from "./episode-order";

function episodeOf(id: string, publishedAt: string | null): ListedEpisode {
  return {
    id,
    title: id,
    publishedAt,
    isPublishedAtApproximate: false,
    lengthSeconds: null,
    sizeBytes: null,
    mediaUrl: null,
    pageUrl: null,
    form: "regular",
  };
}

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
