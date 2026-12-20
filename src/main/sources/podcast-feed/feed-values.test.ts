import { describe, expect, it } from "vitest";
import { readFeedDate, readFeedLengthSeconds, tidyFeedText } from "./feed-values";

describe("readFeedLengthSeconds", () => {
  it("reads plain seconds", () => {
    expect(readFeedLengthSeconds("3444")).toBe(3444);
  });

  it("rounds seconds written with a fraction", () => {
    expect(readFeedLengthSeconds("3444.6")).toBe(3445);
  });

  it("reads minutes and seconds", () => {
    expect(readFeedLengthSeconds("48:45")).toBe(2925);
  });

  it("reads hours, minutes, and seconds, with or without leading zeros", () => {
    expect(readFeedLengthSeconds("1:06:51")).toBe(4011);
    expect(readFeedLengthSeconds("01:10:02")).toBe(4202);
  });

  it("takes minutes above 59 as they are written", () => {
    expect(readFeedLengthSeconds("90:00")).toBe(5400);
  });

  it("ignores spaces around the text", () => {
    expect(readFeedLengthSeconds(" 00:01:30\n")).toBe(90);
  });

  it("returns null for no length, a zero, or another form", () => {
    for (const lengthText of [undefined, "", "0", "00:00:00", "about an hour", "1:2:3:4", "-5"]) {
      expect(readFeedLengthSeconds(lengthText)).toBeNull();
    }
  });
});

describe("readFeedDate", () => {
  it("reads a date with a numeric time zone", () => {
    expect(readFeedDate("Fri, 18 Dec 2026 17:44:00 -0000")).toBe("2026-12-18T17:44:00.000Z");
    expect(readFeedDate("Sat, 19 Dec 2026 08:00:00 +0200")).toBe("2026-12-19T06:00:00.000Z");
    expect(readFeedDate("Sat, 19 Dec 2026 23:30:00 -05:00")).toBe("2026-12-20T04:30:00.000Z");
  });

  it("reads a date with a named time zone", () => {
    expect(readFeedDate("Sat, 19 Dec 2026 08:00:00 GMT")).toBe("2026-12-19T08:00:00.000Z");
    expect(readFeedDate("Sat, 19 Dec 2026 08:00:00 EST")).toBe("2026-12-19T13:00:00.000Z");
    expect(readFeedDate("Fri, 03 Jul 2026 08:00:00 PDT")).toBe("2026-07-03T15:00:00.000Z");
  });

  it("takes a date without a time zone as UTC", () => {
    expect(readFeedDate("Sat, 19 Dec 2026 08:00:00")).toBe("2026-12-19T08:00:00.000Z");
  });

  it("reads a date without the day's name, without seconds, or with the month's full name", () => {
    expect(readFeedDate("19 Dec 2026 08:00 +0000")).toBe("2026-12-19T08:00:00.000Z");
    expect(readFeedDate("Sat, 19 December 2026 08:00:00 GMT")).toBe("2026-12-19T08:00:00.000Z");
  });

  it("reads a year written with two digits", () => {
    expect(readFeedDate("19 Dec 26 08:00:00 GMT")).toBe("2026-12-19T08:00:00.000Z");
    expect(readFeedDate("19 Dec 98 08:00:00 GMT")).toBe("1998-12-19T08:00:00.000Z");
  });

  it("reads a date in the ISO form", () => {
    expect(readFeedDate("2026-12-19T08:00:00+02:00")).toBe("2026-12-19T06:00:00.000Z");
  });

  it("returns null for no date or a text that is none", () => {
    for (const dateText of [undefined, "", "   ", "yesterday", "32 Foo 2026 08:00:00 GMT"]) {
      expect(readFeedDate(dateText)).toBeNull();
    }
  });
});

describe("tidyFeedText", () => {
  it("trims the text and makes every run of whitespace one space", () => {
    expect(tidyFeedText("  Ep. 12:\n\t The   title ")).toBe("Ep. 12: The title");
  });

  it("keeps Hebrew as it is", () => {
    expect(tidyFeedText(" קצר:  האנטישמיות החדשה ")).toBe("קצר: האנטישמיות החדשה");
  });
});
