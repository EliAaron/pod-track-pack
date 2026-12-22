import { describe, expect, it } from "vitest";
import { DownloadTrafficMeter, TRAFFIC_HISTORY_SECONDS } from "./download-traffic-meter";

const SECOND = 1000;
const MEGABYTE = 1_000_000;

/** Notes a download receiving the given bytes a second, every quarter second, over a span of time. */
function noteSteadily(
  meter: DownloadTrafficMeter,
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

describe("DownloadTrafficMeter", () => {
  it("measures a download's speed over the last seconds", () => {
    const meter = new DownloadTrafficMeter();
    noteSteadily(meter, "a", 2 * MEGABYTE, 100, 110);
    expect(meter.readSpeed("a", 110 * SECOND)).toBeCloseTo(2 * MEGABYTE, -3);
  });

  it("tells no speed before a second report, nor for a download it doesn't follow", () => {
    const meter = new DownloadTrafficMeter();
    meter.noteReceived("a", 500_000, 100 * SECOND);
    expect(meter.readSpeed("a", 100 * SECOND)).toBeNull();
    expect(meter.readSpeed("b", 100 * SECOND)).toBeNull();
  });

  it("falls to nothing when nothing arrived lately", () => {
    const meter = new DownloadTrafficMeter();
    noteSteadily(meter, "a", MEGABYTE, 100, 105);
    expect(meter.readSpeed("a", 110 * SECOND)).toBe(0);
  });

  it("measures a fetch that starts over from its new start", () => {
    const meter = new DownloadTrafficMeter();
    noteSteadily(meter, "a", 4 * MEGABYTE, 100, 105);
    noteSteadily(meter, "a", MEGABYTE, 106, 110);
    expect(meter.readSpeed("a", 110 * SECOND)).toBeCloseTo(MEGABYTE, -3);
  });

  it("adds up the followed downloads' speeds, and leaves out a forgotten one", () => {
    const meter = new DownloadTrafficMeter();
    noteSteadily(meter, "a", 2 * MEGABYTE, 100, 110);
    noteSteadily(meter, "b", MEGABYTE, 100, 110);
    expect(meter.readTraffic(110 * SECOND).bytesPerSecond).toBeCloseTo(3 * MEGABYTE, -3);
    meter.forget("a");
    expect(meter.readTraffic(110 * SECOND).bytesPerSecond).toBeCloseTo(MEGABYTE, -3);
  });

  it("keeps what arrived in each of the last 60 whole seconds, the oldest first", () => {
    const meter = new DownloadTrafficMeter();
    noteSteadily(meter, "a", 2 * MEGABYTE, 100, 110);
    meter.forget("a");
    const { lastMinuteBytesBySecond } = meter.readTraffic(130.5 * SECOND);
    expect(lastMinuteBytesBySecond).toHaveLength(TRAFFIC_HISTORY_SECONDS);
    // Seconds 70 to 129 (130 isn't whole yet): the download's seconds 100 to 110 are at 30 to 40
    expect(lastMinuteBytesBySecond[29]).toBe(0);
    expect(lastMinuteBytesBySecond[30]).toBeCloseTo(1.5 * MEGABYTE, -3);
    expect(lastMinuteBytesBySecond[31]).toBeCloseTo(2 * MEGABYTE, -3);
    expect(lastMinuteBytesBySecond[39]).toBeCloseTo(2 * MEGABYTE, -3);
    expect(lastMinuteBytesBySecond[59]).toBe(0);
  });

  it("is active while it follows a download or anything arrived in the last minute", () => {
    const meter = new DownloadTrafficMeter();
    expect(meter.isActive(100 * SECOND)).toBe(false);
    noteSteadily(meter, "a", MEGABYTE, 100, 105);
    meter.forget("a");
    expect(meter.isActive(150 * SECOND)).toBe(true);
    expect(meter.isActive(170 * SECOND)).toBe(false);
  });
});
