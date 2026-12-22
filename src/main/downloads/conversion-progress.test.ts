import { describe, expect, it } from "vitest";
import {
  readConvertedFraction,
  readSoundLengthSeconds,
  readWrittenBytes,
} from "./conversion-progress";

describe("readSoundLengthSeconds", () => {
  it("reads the length from ffmpeg's report of a file", () => {
    const report = [
      "Input #0, mp3, from 'episode.mp3':",
      "  Duration: 02:16:16.88, start: 0.025056, bitrate: 160 kb/s",
      "  Stream #0:0: Audio: mp3, 44100 Hz, stereo, fltp, 160 kb/s",
    ].join("\n");
    expect(readSoundLengthSeconds(report)).toBeCloseTo(2 * 3600 + 16 * 60 + 16.88);
  });

  it("knows no length when the report states none", () => {
    expect(readSoundLengthSeconds("  Duration: N/A, start: 0.000000, bitrate: N/A")).toBeNull();
    expect(readSoundLengthSeconds("episode.mp3: Invalid data found")).toBeNull();
  });
});

describe("readConvertedFraction", () => {
  it("reads how far the run is from the line of the written time", () => {
    expect(readConvertedFraction("out_time_us=900000000", 3600)).toBeCloseTo(0.25);
    expect(readConvertedFraction("out_time_us=0", 3600)).toBe(0);
  });

  it("never passes the whole", () => {
    expect(readConvertedFraction("out_time_us=3600500000", 3600)).toBe(1);
  });

  it("tells nothing from other lines, or before any sound is written", () => {
    expect(readConvertedFraction("out_time=00:15:00.000000", 3600)).toBeNull();
    expect(readConvertedFraction("progress=continue", 3600)).toBeNull();
    expect(readConvertedFraction("out_time_us=N/A", 3600)).toBeNull();
  });

  it("tells nothing for sound whose length is not known", () => {
    expect(readConvertedFraction("out_time_us=900000000", null)).toBeNull();
    expect(readConvertedFraction("out_time_us=900000000", 0)).toBeNull();
  });
});

describe("readWrittenBytes", () => {
  it("reads how much the run has written from the line of the written size", () => {
    expect(readWrittenBytes("total_size=1048576")).toBe(1048576);
  });

  it("tells nothing from other lines, or before anything is written", () => {
    expect(readWrittenBytes("total_size=N/A")).toBeNull();
    expect(readWrittenBytes("out_time_us=900000000")).toBeNull();
  });
});
