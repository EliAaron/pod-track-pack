import { describe, expect, it } from "vitest";
import { readMeasuredLoudness } from "./loudness-measurement";

const REPORT = `  Stream #0:0: Audio: pcm_s16le, 44100 Hz, mono, s16, 705 kb/s
size=N/A time=00:00:29.98 bitrate=N/A speed= 139x
[Parsed_ebur128_0 @ 0000023b0f817c80] Summary:

  Integrated loudness:
    I:         -17.2 LUFS
    Threshold: -27.7 LUFS

  Loudness range:
    LRA:         2.9 LU
    Threshold: -37.8 LUFS
    LRA low:   -19.1 LUFS
    LRA high:  -16.3 LUFS

  Sample peak:
    Peak:       -1.4 dBFS
`;

describe("readMeasuredLoudness", () => {
  it("reads the loudness and the peak from the summary", () => {
    expect(readMeasuredLoudness(REPORT)).toEqual({
      integratedLufs: -17.2,
      samplePeakDecibels: -1.4,
    });
  });

  it("reads a peak above full scale", () => {
    expect(readMeasuredLoudness(REPORT.replace("-1.4 dBFS", "4.7 dBFS"))?.samplePeakDecibels).toBe(
      4.7,
    );
  });

  it("gives no peak for a silent file", () => {
    const silent = REPORT.replace("-17.2 LUFS", "-70.0 LUFS").replace("-1.4 dBFS", "-inf dBFS");
    expect(readMeasuredLoudness(silent)).toEqual({
      integratedLufs: -70,
      samplePeakDecibels: null,
    });
  });

  it("returns null for a report without a summary (e.g. a failed run)", () => {
    expect(readMeasuredLoudness("Invalid data found when processing input")).toBeNull();
  });
});
