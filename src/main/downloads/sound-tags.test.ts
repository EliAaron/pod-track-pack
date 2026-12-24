import { describe, expect, it } from "vitest";
import { toLocalDay } from "./local-day";
import { createGivenSoundTags, createSoundTags, createTagArguments } from "./sound-tags";

const EPISODE = {
  albumName: "News",
  title: "19.12 Morning briefing",
  publishedDay: { year: 2026, month: 12, day: 19 },
  pageUrl: null,
};

describe("createSoundTags", () => {
  it("tags a file with the channel's tag name as album and artist", () => {
    expect(createSoundTags(EPISODE)).toEqual({
      album: "News",
      artist: "News",
      title: "19.12 Morning briefing",
      date: "2026-12-19",
      genre: "Podcast",
      pageUrl: null,
    });
  });

  it("leaves the date out when the day is not known", () => {
    expect(createSoundTags({ ...EPISODE, publishedDay: null }).date).toBeNull();
  });

  it("keeps Hebrew as it is, on one line", () => {
    const tags = createSoundTags({
      ...EPISODE,
      albumName: "שומר סף",
      title: "הם יגלו\n שיש  גבול",
    });
    expect(tags.album).toBe("שומר סף");
    expect(tags.title).toBe("הם יגלו שיש גבול");
  });
});

describe("createGivenSoundTags", () => {
  it("tags a file of its own as the user gave the tags, each on one line, without a genre", () => {
    const tags = createGivenSoundTags(
      { title: " Me at the zoo\n", artist: "jawed", album: "Early  videos", date: "2005" },
      "https://www.youtube.com/watch?v=jNQXAC9IVRw",
    );

    expect(tags).toEqual({
      title: "Me at the zoo",
      artist: "jawed",
      album: "Early videos",
      date: "2005",
      genre: null,
      pageUrl: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
    });
    expect(createTagArguments(tags).some((argument) => argument.startsWith("genre="))).toBe(false);
  });

  it("writes no date where the user gave none", () => {
    const tags = createGivenSoundTags({ title: "Talk", artist: "", album: "", date: "  " }, null);

    expect(tags.date).toBeNull();
  });
});

describe("createTagArguments", () => {
  it("drops the tags the sound came with and writes the new ones as ID3v2.3 alone", () => {
    expect(createTagArguments(createSoundTags(EPISODE))).toEqual([
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      "-id3v2_version",
      "3",
      "-metadata_header_padding",
      "4096",
      "-write_id3v1",
      "0",
      "-metadata",
      "title=19.12 Morning briefing",
      "-metadata",
      "album=News",
      "-metadata",
      "artist=News",
      "-metadata",
      "album_artist=News",
      "-metadata",
      "genre=Podcast",
      "-metadata",
      "date=2026-12-19",
    ]);
  });

  it("writes the link of the episode's page as the page tag, last", () => {
    const pageUrl = "https://www.youtube.com/watch?v=lgeYBYtqzn0&t=5";
    const tagArguments = createTagArguments(createSoundTags({ ...EPISODE, pageUrl }));
    expect(tagArguments.slice(-2)).toEqual(["-metadata", `purl=${pageUrl}`]);
  });

  it("writes no page tag when the page is not known", () => {
    const tagArguments = createTagArguments(createSoundTags(EPISODE));
    expect(tagArguments.some((argument) => argument.startsWith("purl="))).toBe(false);
  });

  it("writes no date when there is none", () => {
    const tagArguments = createTagArguments(createSoundTags({ ...EPISODE, publishedDay: null }));
    expect(tagArguments.some((argument) => argument.startsWith("date="))).toBe(false);
  });
});

describe("toLocalDay", () => {
  it("gives the day a time falls on in this computer's time zone", () => {
    const lateEvening = new Date(2026, 11, 19, 23, 30).toISOString();
    const earlyMorning = new Date(2026, 11, 19, 0, 15).toISOString();
    expect(toLocalDay(lateEvening)).toEqual({ year: 2026, month: 12, day: 19 });
    expect(toLocalDay(earlyMorning)).toEqual({ year: 2026, month: 12, day: 19 });
  });

  it("gives nothing for a missing or unreadable time", () => {
    expect(toLocalDay(null)).toBeNull();
    expect(toLocalDay("3 weeks ago")).toBeNull();
  });
});
