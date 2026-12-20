import { describe, expect, it } from "vitest";
import { isWithinRelevance, markEpisode } from "@shared/episodes/episode-marks";

const NOW = new Date("2026-12-20T10:00:00.000Z");
const newsChannel = { relevanceDays: 2, addedAt: "2026-01-01T00:00:00.000Z" };
const healthChannel = { relevanceDays: null, addedAt: "2026-12-10T00:00:00.000Z" };

describe("isWithinRelevance", () => {
  it("holds for an episode that came out within the channel's relevance days", () => {
    expect(isWithinRelevance("2026-12-19T08:00:00.000Z", newsChannel, NOW)).toBe(true);
    expect(isWithinRelevance("2026-12-18T10:00:00.000Z", newsChannel, NOW)).toBe(true);
  });

  it("doesn't hold once the relevance days have passed", () => {
    expect(isWithinRelevance("2026-12-18T09:59:00.000Z", newsChannel, NOW)).toBe(false);
    expect(isWithinRelevance("2026-11-01T00:00:00.000Z", newsChannel, NOW)).toBe(false);
  });

  it("for a channel set to Always, holds only for what came out after the channel was added", () => {
    expect(isWithinRelevance("2026-12-10T00:00:01.000Z", healthChannel, NOW)).toBe(true);
    expect(isWithinRelevance("2026-12-09T23:00:00.000Z", healthChannel, NOW)).toBe(false);
    expect(isWithinRelevance("2020-05-05T00:00:00.000Z", healthChannel, NOW)).toBe(false);
  });

  it("doesn't hold for an episode whose time is not known or not readable", () => {
    expect(isWithinRelevance(null, newsChannel, NOW)).toBe(false);
    expect(isWithinRelevance("some day", healthChannel, NOW)).toBe(false);
  });
});

describe("markEpisode", () => {
  it("marks an episode worth hearing as new, and any other as older", () => {
    expect(markEpisode(null, "2026-12-19T08:00:00.000Z", newsChannel, NOW)).toBe("new");
    expect(markEpisode(null, "2026-12-01T08:00:00.000Z", newsChannel, NOW)).toBe("older");
  });

  it("never marks a downloaded or hidden episode as new", () => {
    expect(markEpisode("downloaded", "2026-12-19T08:00:00.000Z", newsChannel, NOW)).toBe(
      "downloaded",
    );
    expect(markEpisode("hidden", "2026-12-19T08:00:00.000Z", newsChannel, NOW)).toBe("hidden");
    expect(markEpisode("downloaded", "2020-01-01T00:00:00.000Z", healthChannel, NOW)).toBe(
      "downloaded",
    );
  });
});
