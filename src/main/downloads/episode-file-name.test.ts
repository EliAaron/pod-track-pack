import { describe, expect, it } from "vitest";
import { createAlbumFolderName, createEpisodeName } from "./episode-file-name";
import type { LocalDay } from "./local-day";

const DAY: LocalDay = { year: 2026, month: 12, day: 19 };

describe("createEpisodeName", () => {
  it("names an episode by the day and month it came out and its title", () => {
    expect(createEpisodeName("Morning briefing", DAY, "dayAndMonth")).toBe(
      "19.12 Morning briefing",
    );
  });

  it("writes the full date or none, as the date style says", () => {
    expect(createEpisodeName("Morning briefing", DAY, "fullDate")).toBe(
      "2026-12-19 Morning briefing",
    );
    expect(createEpisodeName("Morning briefing", DAY, "none")).toBe("Morning briefing");
  });

  it("writes one-digit months and days with two digits", () => {
    const day = { year: 2026, month: 1, day: 5 };
    expect(createEpisodeName("Title", day, "dayAndMonth")).toBe("05.01 Title");
    expect(createEpisodeName("Title", day, "fullDate")).toBe("2026-01-05 Title");
  });

  it("uses the title alone when the day is not known", () => {
    expect(createEpisodeName("Morning briefing", null, "dayAndMonth")).toBe("Morning briefing");
  });

  it("keeps Hebrew as it is", () => {
    expect(
      createEpisodeName("הם יגלו שיש גבול. משמורת משותפת 59 עם עירית לינור", DAY, "dayAndMonth"),
    ).toBe("19.12 הם יגלו שיש גבול. משמורת משותפת 59 עם עירית לינור");
  });

  it("replaces the characters Windows doesn't allow", () => {
    expect(
      createEpisodeName(
        'Ep. 2570 - "Epstein" Fallout: It\'s <Only> Getting/Worse\\Now?*|',
        DAY,
        "dayAndMonth",
      ),
    ).toBe("19.12 Ep. 2570 - 'Epstein' Fallout It's Only Getting Worse Now");
  });

  it("removes control characters, direction marks, and line breaks", () => {
    expect(createEpisodeName("גדי טאוב\u200f:\u0007 שומר\nסף\u202c", DAY, "dayAndMonth")).toBe(
      "19.12 גדי טאוב שומר סף",
    );
  });

  it("removes dots and spaces from the end of the name", () => {
    expect(createEpisodeName("What now... ", DAY, "dayAndMonth")).toBe("19.12 What now");
  });

  it("shortens a long title at the end of a word", () => {
    const longTitle = Array.from({ length: 40 }, (_, index) => `word${index}`).join(" ");
    const name = createEpisodeName(longTitle, DAY, "dayAndMonth");
    expect(name.length).toBeLessThanOrEqual(116);
    expect(name.length).toBeGreaterThan(100);
    expect(name.startsWith("19.12 word0 word1 ")).toBe(true);
    expect(name).toMatch(/ word\d+$/);
    expect(longTitle).toContain(name.slice("19.12 ".length));
  });

  it("keeps a whole last word that ends exactly at the limit", () => {
    // 11 characters of date and space, then words that fill the name up to its limit of 116
    const title = `${"a".repeat(50)} ${"b".repeat(54)} cut`;
    expect(createEpisodeName(title, DAY, "fullDate")).toBe(
      `2026-12-19 ${"a".repeat(50)} ${"b".repeat(54)}`,
    );
  });

  it("cuts one very long word at the limit", () => {
    expect(createEpisodeName("x".repeat(300), null, "dayAndMonth")).toBe("x".repeat(116));
  });

  it("never cuts through the middle of a two-unit character", () => {
    expect(createEpisodeName(`${"x".repeat(115)}😀😀`, null, "dayAndMonth")).toBe("x".repeat(115));
  });

  it("doesn't leave a separator at the end of a shortened name", () => {
    const title = `${"a".repeat(100)} - ${"b".repeat(40)}`;
    expect(createEpisodeName(title, null, "dayAndMonth")).toBe("a".repeat(100));
  });

  it("avoids the names Windows keeps for devices", () => {
    expect(createEpisodeName("NUL", null, "dayAndMonth")).toBe("_NUL");
    expect(createEpisodeName("con.fig", null, "dayAndMonth")).toBe("_con.fig");
    expect(createEpisodeName("COM1", null, "dayAndMonth")).toBe("_COM1");
    expect(createEpisodeName("Console", null, "dayAndMonth")).toBe("Console");
    expect(createEpisodeName("NUL", DAY, "dayAndMonth")).toBe("19.12 NUL");
  });

  it("falls back to a general name when nothing of the title can be kept", () => {
    expect(createEpisodeName("???", null, "dayAndMonth")).toBe("Episode");
    expect(createEpisodeName("", null, "dayAndMonth")).toBe("Episode");
    expect(createEpisodeName("???", DAY, "dayAndMonth")).toBe("19.12");
    expect(createEpisodeName("???", DAY, "none")).toBe("Episode");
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
