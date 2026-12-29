import { describe, expect, it } from "vitest";
import type { ListedEpisode } from "@shared/sources/listed-episode";
import type { FeedVideo } from "./youtube-feed-videos";
import {
  applyOriginalTitles,
  collectOriginalTitles,
  createWaitingVideosState,
  findVideosToAskAbout,
  readWaitingVideoIds,
} from "./youtube-original-titles";

function episodeOf(id: string, title: string): ListedEpisode {
  return {
    id,
    title,
    publishedAt: null,
    isPublishedAtApproximate: false,
    lengthSeconds: null,
    sizeBytes: null,
    mediaUrl: null,
    pageUrl: null,
    form: "regular",
  };
}

function knownOf(...episodes: ListedEpisode[]): Map<string, ListedEpisode> {
  return new Map(episodes.map((episode) => [episode.id, episode]));
}

function feedOf(titlesById: Record<string, string | null>): Map<string, FeedVideo> {
  return new Map(
    Object.entries(titlesById).map(([id, title]) => [id, { publishedAt: null, title }]),
  );
}

function titlesOf(episodes: readonly ListedEpisode[]): string[][] {
  return episodes.map((episode) => [episode.id, episode.title]);
}

describe("the videos waiting for their original titles", () => {
  const known = knownOf(episodeOf("a", "A"), episodeOf("b", "B"));

  it("are all the known ones in a list made before original titles were asked for", () => {
    expect(readWaitingVideoIds({ videosEnded: "true" }, known)).toEqual(["a", "b"]);
  });

  it("are read back as they were kept", () => {
    expect(readWaitingVideoIds(createWaitingVideosState(["b", "c"]), known)).toEqual(["b", "c"]);
    expect(readWaitingVideoIds(createWaitingVideosState([]), known)).toEqual([]);
  });
});

describe("collectOriginalTitles", () => {
  it("takes the feed's titles, and the known ones of videos that don't wait for theirs", () => {
    const known = knownOf(
      episodeOf("a", "פרק א"),
      episodeOf("b", "Part B"),
      episodeOf("c", "Part C"),
      episodeOf("d", "שם ישן"),
      episodeOf("e", "פרק ה"),
    );

    const titles = collectOriginalTitles(
      known,
      ["b", "c"],
      feedOf({ c: "פרק ג", d: "שם חדש", e: null, new: "פרק חדש" }),
    );

    expect(Object.fromEntries(titles)).toEqual({
      a: "פרק א",
      c: "פרק ג",
      d: "שם חדש",
      e: "פרק ה",
      new: "פרק חדש",
    });
  });
});

describe("findVideosToAskAbout", () => {
  it("gives each video without an original title once, the listed ones first", () => {
    const listed = [episodeOf("new", "New"), episodeOf("a", "A"), episodeOf("b", "B")];

    expect(findVideosToAskAbout(listed, ["c", "b"], new Map([["a", "פרק א"]]))).toEqual([
      "new",
      "b",
      "c",
    ]);
  });
});

describe("applyOriginalTitles", () => {
  it("doesn't let a listed translation replace a known original title", () => {
    const known = knownOf(episodeOf("a", "פרק א"));
    const originalTitles = collectOriginalTitles(known, [], new Map());

    const episodes = applyOriginalTitles([episodeOf("a", "Part A")], known, originalTitles);

    expect(titlesOf(episodes)).toEqual([["a", "פרק א"]]);
  });

  it("keeps the listed title of a video without an original one", () => {
    expect(titlesOf(applyOriginalTitles([episodeOf("a", "Part A")], new Map(), new Map()))).toEqual(
      [["a", "Part A"]],
    );
  });

  it("adds the known episodes whose titles change, and no others", () => {
    const known = knownOf(
      episodeOf("a", "Part A"),
      episodeOf("b", "פרק ב"),
      episodeOf("c", "Part C"),
    );
    const originalTitles = new Map([
      ["a", "פרק א"],
      ["b", "פרק ב"],
      ["not-known", "פרק אחר"],
    ]);

    const episodes = applyOriginalTitles([episodeOf("new", "New")], known, originalTitles);

    expect(titlesOf(episodes)).toEqual([
      ["new", "New"],
      ["a", "פרק א"],
    ]);
  });
});
