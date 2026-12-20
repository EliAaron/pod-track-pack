import { describe, expect, it } from "vitest";
import type { ReadListEntry } from "./youtube-entries";
import {
  LatestEpisodeCollector,
  OlderEpisodeCollector,
  WholeListCollector,
  type EntryCollector,
} from "./youtube-entry-collecting";

/** Makes an entry that reads as an episode. */
function entryOf(videoId: string): ReadListEntry {
  return {
    videoId,
    episode: {
      id: videoId,
      title: `Video ${videoId}`,
      publishedAt: null,
      isPublishedAtApproximate: false,
      lengthSeconds: null,
      sizeBytes: null,
      mediaUrl: null,
      pageUrl: null,
      form: "regular",
    },
  };
}

/** Makes an entry that is left out of the episodes (e.g. a broadcast still running). */
function leftOutEntryOf(videoId: string | null): ReadListEntry {
  return { videoId, episode: null };
}

/**
 * Gives a collector a list's entries from its start, as reading the list does, until it has enough.
 *
 * @returns How many entries it took.
 */
function giveEntries(collector: EntryCollector, entries: readonly ReadListEntry[]): number {
  let takenCount = 0;
  for (const entry of entries) {
    takenCount += 1;
    if (collector.take(entry)) {
      break;
    }
  }
  return takenCount;
}

function idsOf(collector: { episodes: readonly { id: string }[] }): string[] {
  return collector.episodes.map((episode) => episode.id);
}

describe("LatestEpisodeCollector", () => {
  it("collects the new episodes and stops at the third known one in a row", () => {
    const collector = new LatestEpisodeCollector(new Set(["c", "d", "e", "f"]));
    const entries = ["a", "b", "c", "d", "e", "f"].map(entryOf);

    expect(giveEntries(collector, entries)).toBe(5);
    expect(idsOf(collector)).toEqual(["a", "b", "c", "d", "e"]);
    expect(collector.hasReachedKnownEpisodes).toBe(true);
  });

  it("goes on past known episodes that a new one stands between", () => {
    const collector = new LatestEpisodeCollector(new Set(["b", "c", "e", "f", "g"]));
    const entries = ["a", "b", "c", "late", "e", "f", "g", "h"].map(entryOf);

    expect(giveEntries(collector, entries)).toBe(7);
    expect(idsOf(collector)).toEqual(["a", "b", "c", "late", "e", "f", "g"]);
  });

  it("has not reached the known episodes when the entries end before three in a row", () => {
    const collector = new LatestEpisodeCollector(new Set(["c", "d"]));

    giveEntries(collector, ["a", "b", "c", "d"].map(entryOf));

    expect(idsOf(collector)).toEqual(["a", "b", "c", "d"]);
    expect(collector.hasReachedKnownEpisodes).toBe(false);
  });

  it("collects everything given when nothing is known", () => {
    const collector = new LatestEpisodeCollector(new Set());

    expect(giveEntries(collector, ["a", "b", "c"].map(entryOf))).toBe(3);
    expect(idsOf(collector)).toEqual(["a", "b", "c"]);
    expect(collector.hasReachedKnownEpisodes).toBe(false);
  });

  it("passes over entries that are left out, without counting them", () => {
    const collector = new LatestEpisodeCollector(new Set(["b", "c", "d"]));
    const entries = [
      leftOutEntryOf("running"),
      entryOf("a"),
      entryOf("b"),
      leftOutEntryOf(null),
      entryOf("c"),
      entryOf("d"),
      entryOf("e"),
    ];

    expect(giveEntries(collector, entries)).toBe(6);
    expect(idsOf(collector)).toEqual(["a", "b", "c", "d"]);
  });
});

describe("OlderEpisodeCollector", () => {
  it("collects the episodes after the known ones, up to the wanted number", () => {
    const collector = new OlderEpisodeCollector(new Set(["a", "b"]), 2);
    const entries = ["a", "b", "c", "d", "e"].map(entryOf);

    expect(giveEntries(collector, entries)).toBe(4);
    expect(idsOf(collector)).toEqual(["c", "d"]);
  });

  it("leaves what stands before every known episode to the next request for the latest", () => {
    const collector = new OlderEpisodeCollector(new Set(["b"]), 10);

    giveEntries(collector, ["new", "b", "c"].map(entryOf));

    expect(idsOf(collector)).toEqual(["c"]);
  });

  it("collects what is not known between known episodes too", () => {
    const collector = new OlderEpisodeCollector(new Set(["a", "c"]), 10);

    giveEntries(collector, ["a", "gap", "c", "d"].map(entryOf));

    expect(idsOf(collector)).toEqual(["gap", "d"]);
  });

  it("takes a known video as passed also when it is now left out", () => {
    const collector = new OlderEpisodeCollector(new Set(["a"]), 10);

    giveEntries(collector, [leftOutEntryOf("a"), entryOf("b"), leftOutEntryOf("c"), entryOf("d")]);

    expect(idsOf(collector)).toEqual(["b", "d"]);
  });

  it("collects nothing when no entry is known", () => {
    const collector = new OlderEpisodeCollector(new Set(["z"]), 10);

    expect(giveEntries(collector, ["a", "b"].map(entryOf))).toBe(2);
    expect(idsOf(collector)).toEqual([]);
  });
});

describe("WholeListCollector", () => {
  it("collects every episode and never has enough", () => {
    const collector = new WholeListCollector();
    const entries = [entryOf("a"), leftOutEntryOf("gone"), entryOf("b"), entryOf("c")];

    expect(giveEntries(collector, entries)).toBe(4);
    expect(idsOf(collector)).toEqual(["a", "b", "c"]);
  });
});
