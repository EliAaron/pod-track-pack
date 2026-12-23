import { describe, expect, it } from "vitest";
import { formatRemainingTime, formatSizeProgress, formatWorkTimes } from "./formats";

const MEGABYTE = 1024 * 1024;
const STARTED_AT = 1_000_000;

describe("formatWorkTimes", () => {
  it("writes the time gone by and the whole expected time", () => {
    const times = {
      startedAtMilliseconds: STARTED_AT,
      expectedEndAtMilliseconds: STARTED_AT + 20_000,
    };
    expect(formatWorkTimes(times, STARTED_AT + 12_000)).toBe("Time: 0:12 / 0:20");
    expect(formatRemainingTime(times, STARTED_AT + 12_000)).toBe("Remaining 0:08");
  });

  it("leaves the whole time open while no end is expected yet", () => {
    const times = { startedAtMilliseconds: STARTED_AT, expectedEndAtMilliseconds: null };
    expect(formatWorkTimes(times, STARTED_AT + 4000)).toBe("Time: 0:04 / …");
    expect(formatRemainingTime(times, STARTED_AT + 4000)).toBeNull();
  });

  it("never writes a whole time below the time gone by, and opens it again once the work is late", () => {
    const times = {
      startedAtMilliseconds: STARTED_AT,
      expectedEndAtMilliseconds: STARTED_AT + 20_000,
    };
    expect(formatWorkTimes(times, STARTED_AT + 22_000)).toBe("Time: 0:22 / 0:22");
    expect(formatRemainingTime(times, STARTED_AT + 22_000)).toBe("Remaining 0:00");
    expect(formatWorkTimes(times, STARTED_AT + 25_000)).toBe("Time: 0:25 / …");
    expect(formatRemainingTime(times, STARTED_AT + 25_000)).toBeNull();
  });
});

describe("formatSizeProgress", () => {
  it("writes both sizes in the whole size's unit", () => {
    expect(formatSizeProgress(12 * MEGABYTE, 72 * MEGABYTE)).toBe("12 / 72 MB");
    expect(formatSizeProgress(307 * MEGABYTE, 1434 * MEGABYTE)).toBe("0.3 / 1.4 GB");
    expect(formatSizeProgress(0, 500 * 1024)).toBe("0 / 500 KB");
  });

  it("never writes more done than the whole", () => {
    expect(formatSizeProgress(80 * MEGABYTE, 72 * MEGABYTE)).toBe("72 / 72 MB");
  });
});
