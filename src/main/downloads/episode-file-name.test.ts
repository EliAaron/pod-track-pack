import { describe, expect, it } from "vitest";
import { createAlbumFolderName, createEpisodeFileName } from "./episode-file-name";
import type { LocalDay } from "./local-day";

const DAY: LocalDay = { year: 2026, month: 12, day: 19 };

describe("createEpisodeFileName", () => {
  it("names a file by the day it came out and its title", () => {
    expect(createEpisodeFileName("Morning briefing", DAY)).toBe("2026-12-19 Morning briefing.mp3");
  });

  it("writes one-digit months and days with two digits, so names sort by time", () => {
    expect(createEpisodeFileName("Title", { year: 2026, month: 1, day: 5 })).toBe(
      "2026-01-05 Title.mp3",
    );
  });

  it("uses the title alone when the day is not known", () => {
    expect(createEpisodeFileName("Morning briefing", null)).toBe("Morning briefing.mp3");
  });

  it("keeps Hebrew as it is", () => {
    expect(createEpisodeFileName("הם יגלו שיש גבול. משמורת משותפת 59 עם עירית לינור", DAY)).toBe(
      "2026-12-19 הם יגלו שיש גבול. משמורת משותפת 59 עם עירית לינור.mp3",
    );
  });

  it("replaces the characters Windows doesn't allow", () => {
    expect(
      createEpisodeFileName(
        'Ep. 2570 - "Epstein" Fallout: It\'s <Only> Getting/Worse\\Now?*|',
        DAY,
      ),
    ).toBe("2026-12-19 Ep. 2570 - 'Epstein' Fallout It's Only Getting Worse Now.mp3");
  });

  it("removes control characters, direction marks, and line breaks", () => {
    expect(createEpisodeFileName("גדי טאוב\u200f:\u0007 שומר\nסף\u202c", DAY)).toBe(
      "2026-12-19 גדי טאוב שומר סף.mp3",
    );
  });

  it("removes dots and spaces from the end of the name", () => {
    expect(createEpisodeFileName("What now... ", DAY)).toBe("2026-12-19 What now.mp3");
  });

  it("shortens a long title at the end of a word", () => {
    const longTitle = Array.from({ length: 40 }, (_, index) => `word${index}`).join(" ");
    const fileName = createEpisodeFileName(longTitle, DAY);
    expect(fileName.length).toBeLessThanOrEqual(120);
    expect(fileName.length).toBeGreaterThan(100);
    expect(fileName.startsWith("2026-12-19 word0 word1 ")).toBe(true);
    expect(fileName).toMatch(/ word\d+\.mp3$/);
    expect(longTitle).toContain(fileName.slice("2026-12-19 ".length, -".mp3".length));
  });

  it("keeps a whole last word that ends exactly at the limit", () => {
    // 11 characters of date and space, then words that fill the name up to its limit of 116
    const title = `${"a".repeat(50)} ${"b".repeat(54)} cut`;
    expect(createEpisodeFileName(title, DAY)).toBe(
      `2026-12-19 ${"a".repeat(50)} ${"b".repeat(54)}.mp3`,
    );
  });

  it("cuts one very long word at the limit", () => {
    const fileName = createEpisodeFileName("x".repeat(300), null);
    expect(fileName).toBe(`${"x".repeat(116)}.mp3`);
  });

  it("never cuts through the middle of a two-unit character", () => {
    const fileName = createEpisodeFileName(`${"x".repeat(115)}😀😀`, null);
    expect(fileName).toBe(`${"x".repeat(115)}.mp3`);
  });

  it("doesn't leave a separator at the end of a shortened name", () => {
    const title = `${"a".repeat(100)} - ${"b".repeat(40)}`;
    expect(createEpisodeFileName(title, null)).toBe(`${"a".repeat(100)}.mp3`);
  });

  it("avoids the names Windows keeps for devices", () => {
    expect(createEpisodeFileName("NUL", null)).toBe("_NUL.mp3");
    expect(createEpisodeFileName("con.fig", null)).toBe("_con.fig.mp3");
    expect(createEpisodeFileName("COM1", null)).toBe("_COM1.mp3");
    expect(createEpisodeFileName("Console", null)).toBe("Console.mp3");
    expect(createEpisodeFileName("NUL", DAY)).toBe("2026-12-19 NUL.mp3");
  });

  it("falls back to a general name when nothing of the title can be kept", () => {
    expect(createEpisodeFileName("???", null)).toBe("Episode.mp3");
    expect(createEpisodeFileName("", null)).toBe("Episode.mp3");
    expect(createEpisodeFileName("???", DAY)).toBe("2026-12-19.mp3");
  });
});

describe("createAlbumFolderName", () => {
  it("makes an album's name safe for a folder", () => {
    expect(createAlbumFolderName("News: Morning/Evening.")).toBe("News Morning Evening");
  });

  it("keeps Hebrew as it is", () => {
    expect(createAlbumFolderName("שומר סף")).toBe("שומר סף");
  });

  it("avoids device names and empty names", () => {
    expect(createAlbumFolderName("AUX")).toBe("_AUX");
    expect(createAlbumFolderName("  ")).toBe("Podcasts");
  });

  it("shortens a long name", () => {
    const folderName = createAlbumFolderName("album ".repeat(40));
    expect(folderName.length).toBeLessThanOrEqual(80);
    expect(folderName.endsWith("album")).toBe(true);
  });
});
