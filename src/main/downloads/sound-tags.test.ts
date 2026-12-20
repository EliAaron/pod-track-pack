import { describe, expect, it } from "vitest";
import { toLocalDay } from "./local-day";
import { createSoundTags, createTagArguments } from "./sound-tags";

const EPISODE = {
  albumName: "News",
  title: "Morning briefing",
  publishedDay: { year: 2026, month: 12, day: 19 },
  isDatePutBeforeTitle: false,
};

describe("createSoundTags", () => {
  it("tags a file with the channel's tag name as album and artist", () => {
    expect(createSoundTags(EPISODE)).toEqual({
      album: "News",
      artist: "News",
      title: "Morning briefing",
      date: "2026-12-19",
      genre: "Podcast",
    });
  });

  it("puts the day and month before the title when asked", () => {
    expect(createSoundTags({ ...EPISODE, isDatePutBeforeTitle: true }).title).toBe(
      "19.12 Morning briefing",
    );
    expect(
      createSoundTags({
        ...EPISODE,
        isDatePutBeforeTitle: true,
        publishedDay: { year: 2027, month: 1, day: 5 },
      }).title,
    ).toBe("05.01 Morning briefing");
  });

  it("leaves the date out when the day is not known", () => {
    const tags = createSoundTags({ ...EPISODE, isDatePutBeforeTitle: true, publishedDay: null });
    expect(tags.title).toBe("Morning briefing");
    expect(tags.date).toBeNull();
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

describe("createTagArguments", () => {
  it("drops the tags the sound came with and writes the new ones as ID3v2.3 alone", () => {
    expect(createTagArguments(createSoundTags(EPISODE))).toEqual([
      "-map_metadata",
      "-1",
      "-map_chapters",
      "-1",
      "-id3v2_version",
      "3",
      "-write_id3v1",
      "0",
      "-metadata",
      "title=Morning briefing",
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
