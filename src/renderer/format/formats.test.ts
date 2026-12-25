import { describe, expect, it } from "vitest";
import { formatRemainingTime, formatSize, formatSizeProgress, formatWorkTimes } from "./formats";

const KILOBYTE = 1024;
const MEGABYTE = 1024 * 1024;
const GIGABYTE = 1024 * 1024 * 1024;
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

// What is expected here is what Windows' own function (StrFormatByteSizeW) writes for these sizes
describe("formatSize", () => {
  it("writes three digits, cut off and not rounded", () => {
    expect(formatSize(1024)).toBe("1.00 KB");
    expect(formatSize(10239)).toBe("9.99 KB");
    expect(formatSize(75_979_817)).toBe("72.4 MB");
    expect(formatSize(138_139_402)).toBe("131 MB");
    expect(formatSize(3_389_390_848)).toBe("3.15 GB");
    expect(formatSize(39_695_913_111)).toBe("36.9 GB");
    expect(formatSize(494_286_311_260)).toBe("460 GB");
    expect(formatSize(2_000_273_643_930)).toBe("1.81 TB");
  });

  it("cuts off to whole units of the next smaller one first", () => {
    // 7383.46 KB count as 7383, which are 7.2099 MB; the exact size is 7.2104 MB
    expect(formatSize(7_560_665)).toBe("7.20 MB");
    expect(formatSize(3_318_335_400)).toBe("3.08 GB");
  });

  it("goes over to the next unit from 1000 on", () => {
    expect(formatSize(1000 * KILOBYTE - 1)).toBe("999 KB");
    expect(formatSize(1000 * KILOBYTE)).toBe("0.97 MB");
    expect(formatSize(1000 * MEGABYTE)).toBe("0.97 GB");
    expect(formatSize(1000 * GIGABYTE)).toBe("0.97 TB");
  });

  it("writes nothing at all without decimals", () => {
    expect(formatSize(0)).toBe("0 KB");
  });
});

describe("formatSizeProgress", () => {
  it("writes both sizes in the whole size's unit, with as many decimals", () => {
    expect(formatSizeProgress(12 * MEGABYTE, 75_979_817)).toBe("12.0 / 72.4 MB");
    expect(formatSizeProgress(12.7 * MEGABYTE, 131 * MEGABYTE)).toBe("12 / 131 MB");
    expect(formatSizeProgress(307 * MEGABYTE, 1434 * MEGABYTE)).toBe("0.29 / 1.40 GB");
    expect(formatSizeProgress(0, 500 * KILOBYTE)).toBe("0 / 500 KB");
  });

  it("never writes more done than the whole", () => {
    expect(formatSizeProgress(80 * MEGABYTE, 72 * MEGABYTE)).toBe("72.0 / 72.0 MB");
  });
});
