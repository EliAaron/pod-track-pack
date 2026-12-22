import { describe, expect, it } from "vitest";
import type { Download } from "@shared/downloads/download";
import { DownloadTimeEstimator } from "./download-time-estimator";

const SECOND = 1000;

type TimedDownload = Pick<Download, "form" | "state" | "fetchedFraction" | "convertedFraction">;

/** Notes a download every quarter second until the given second, as the function describes it then. */
function noteUntil(
  estimator: DownloadTimeEstimator,
  untilSeconds: number,
  describeAt: (atSeconds: number) => TimedDownload,
): void {
  for (let atMilliseconds = 250; atMilliseconds <= untilSeconds * SECOND; atMilliseconds += 250) {
    estimator.noteProgress(describeAt(atMilliseconds / SECOND), atMilliseconds);
  }
}

describe("DownloadTimeEstimator", () => {
  it("follows the converting where it is slower than the fetching, while the sound still arrives", () => {
    const estimator = new DownloadTimeEstimator(0);
    // Fetched at 10% a second; converted from the first second on at 4% a second
    noteUntil(estimator, 6, (atSeconds) => ({
      form: "sound",
      state: "fetching",
      fetchedFraction: atSeconds / 10,
      convertedFraction: Math.max(0, (atSeconds - 1) * 0.04),
    }));
    // The fetching ends at 10 seconds, the converting at 26
    expect(estimator.readTimes(6 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(26 * SECOND, -3);
  });

  it("goes by the whole download until its second step has gone on for a while", () => {
    const estimator = new DownloadTimeEstimator(0);
    noteUntil(estimator, 5, (atSeconds) => ({
      form: "sound",
      state: "fetching",
      fetchedFraction: atSeconds / 10,
      convertedFraction: null,
    }));
    // A quarter of the whole done in 5 seconds (the fetching is its first half)
    expect(estimator.readTimes(5 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(20 * SECOND, -3);
  });

  it("doesn't count the time before the size of what is fetched is known", () => {
    const estimator = new DownloadTimeEstimator(0);
    // Nothing known for 5 seconds (e.g. while YouTube's video is looked up), then 10% a second
    noteUntil(estimator, 8, (atSeconds) => ({
      form: "originalAudio",
      state: "fetching",
      fetchedFraction: atSeconds <= 5 ? null : (atSeconds - 5) / 10,
      convertedFraction: null,
    }));
    expect(estimator.readTimes(8 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(15 * SECOND, -3);
  });

  it("ends a download without a second step with its fetching", () => {
    const estimator = new DownloadTimeEstimator(0);
    noteUntil(estimator, 5, (atSeconds) => ({
      form: "originalAudio",
      state: "fetching",
      fetchedFraction: atSeconds / 10,
      convertedFraction: null,
    }));
    expect(estimator.readTimes(5 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(10 * SECOND, -3);
  });
});
