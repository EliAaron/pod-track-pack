import { describe, expect, it } from "vitest";
import { ByteCountSeries } from "./byte-count-series";

const KEPT_MILLISECONDS = 120_000;

/** Notes a count that grows evenly, every quarter second, from one time until another. */
function noteSteadily(
  series: ByteCountSeries,
  bytesPerSecond: number,
  fromMilliseconds: number,
  untilMilliseconds: number,
): void {
  const startBytes = series.getLatest()?.byteCount ?? 0;
  for (let at = fromMilliseconds; at <= untilMilliseconds; at += 250) {
    series.note(startBytes + (bytesPerSecond * (at - fromMilliseconds)) / 1000, at);
  }
}

describe("ByteCountSeries", () => {
  it("tells the speed at times between the notes", () => {
    const series = new ByteCountSeries(KEPT_MILLISECONDS);
    noteSteadily(series, 4000, 10_000, 14_000);
    const speeds = series.readSpeeds([11_000, 12_100, 13_333]);
    expect(speeds).toHaveLength(3);
    speeds.forEach((speed) => expect(speed).toBeCloseTo(4000));
  });

  it("tells none before the first second is over, nor after the last note", () => {
    const series = new ByteCountSeries(KEPT_MILLISECONDS);
    noteSteadily(series, 4000, 10_000, 12_000);
    expect(series.readSpeeds([9000, 10_500, 12_001])).toEqual([null, null, null]);
  });

  it("tells none across a time it wasn't noted in, unless nothing was added meanwhile", () => {
    const grown = new ByteCountSeries(KEPT_MILLISECONDS);
    grown.note(1000, 10_000);
    grown.note(9000, 20_000);
    expect(grown.readSpeeds([15_000])).toEqual([null]);

    const unchanged = new ByteCountSeries(KEPT_MILLISECONDS);
    unchanged.note(1000, 10_000);
    unchanged.note(1000, 20_000);
    expect(unchanged.readSpeeds([15_000])).toEqual([0]);
  });

  it("joins notes that come close together without losing what they add", () => {
    const series = new ByteCountSeries(KEPT_MILLISECONDS);
    for (let at = 0; at <= 3000; at += 10) {
      series.note(at * 5, at);
    }
    expect(series.readSpeeds([2000])[0]).toBeCloseTo(5000);
  });

  it("starts over when the count falls", () => {
    const series = new ByteCountSeries(KEPT_MILLISECONDS);
    noteSteadily(series, 4000, 0, 3000);
    series.note(0, 3250);
    expect(series.readSpeeds([2000, 3250])).toEqual([null, null]);
  });

  it("forgets what lies further back than speeds are told", () => {
    const series = new ByteCountSeries(2000);
    noteSteadily(series, 4000, 0, 10_000);
    expect(series.readSpeeds([3000])).toEqual([null]);
    expect(series.readSpeeds([8000])[0]).toBeCloseTo(4000);
  });
});
