import { describe, expect, it } from "vitest";
import { DownloadSpeedMeter } from "./download-speed-meter";

const SECOND = 1000;
const MEGABYTE = 1_000_000;

/** Notes a download receiving the given bytes a second, every quarter second, over a span of time. */
function noteSteadily(
  meter: DownloadSpeedMeter,
  downloadId: string,
  bytesPerSecond: number,
  fromSeconds: number,
  untilSeconds: number,
): void {
  for (
    let atMilliseconds = fromSeconds * SECOND;
    atMilliseconds <= untilSeconds * SECOND;
    atMilliseconds += 250
  ) {
    meter.noteReceived(
      downloadId,
      (bytesPerSecond * (atMilliseconds - fromSeconds * SECOND)) / SECOND,
      atMilliseconds,
    );
  }
}

describe("DownloadSpeedMeter", () => {
  it("measures a download's speed over the last seconds", () => {
    const meter = new DownloadSpeedMeter();
    noteSteadily(meter, "a", 2 * MEGABYTE, 100, 110);
    expect(meter.readSpeed("a", 110 * SECOND)).toBeCloseTo(2 * MEGABYTE, -3);
  });

  it("tells no speed before a second report, nor for a download it doesn't follow", () => {
    const meter = new DownloadSpeedMeter();
    meter.noteReceived("a", 500_000, 100 * SECOND);
    expect(meter.readSpeed("a", 100 * SECOND)).toBeNull();
    expect(meter.readSpeed("b", 100 * SECOND)).toBeNull();
  });

  it("falls to nothing when nothing arrived lately", () => {
    const meter = new DownloadSpeedMeter();
    noteSteadily(meter, "a", MEGABYTE, 100, 105);
    expect(meter.readSpeed("a", 110 * SECOND)).toBe(0);
  });

  it("measures a fetch that starts over from its new start", () => {
    const meter = new DownloadSpeedMeter();
    noteSteadily(meter, "a", 4 * MEGABYTE, 100, 105);
    noteSteadily(meter, "a", MEGABYTE, 106, 110);
    expect(meter.readSpeed("a", 110 * SECOND)).toBeCloseTo(MEGABYTE, -3);
  });

  it("tells how much arrived since the last note, without what was there at the first one", () => {
    const meter = new DownloadSpeedMeter();
    expect(meter.noteReceived("a", 5 * MEGABYTE, 100 * SECOND)).toBe(0);
    expect(meter.noteReceived("a", 7 * MEGABYTE, 101 * SECOND)).toBe(2 * MEGABYTE);
    meter.forget("a");
    expect(meter.noteReceived("a", 7 * MEGABYTE, 200 * SECOND)).toBe(0);
  });
});
