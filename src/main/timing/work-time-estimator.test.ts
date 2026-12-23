import { describe, expect, it } from "vitest";
import { WorkTimeEstimator } from "./work-time-estimator";

const SECOND = 1000;

/** Notes steady progress from the start, at the given share of the work a second, every quarter second. */
function noteSteadily(
  estimator: WorkTimeEstimator,
  fractionPerSecond: number,
  untilSeconds: number,
): void {
  for (let atMilliseconds = 250; atMilliseconds <= untilSeconds * SECOND; atMilliseconds += 250) {
    estimator.noteProgress((fractionPerSecond * atMilliseconds) / SECOND, atMilliseconds);
  }
}

describe("WorkTimeEstimator", () => {
  it("tells no end in the work's first seconds, nor before anything is done", () => {
    const estimator = new WorkTimeEstimator(0);
    expect(estimator.readTimes(10 * SECOND)).toEqual({
      startedAtMilliseconds: 0,
      expectedEndAtMilliseconds: null,
    });
    estimator.noteProgress(0.2, 2 * SECOND);
    expect(estimator.readTimes(2 * SECOND).expectedEndAtMilliseconds).toBeNull();
  });

  it("expects steady work to end when its speed so far says", () => {
    const estimator = new WorkTimeEstimator(0);
    noteSteadily(estimator, 0.1, 5);
    expect(estimator.readTimes(5 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(10 * SECOND, -2);
  });

  it("doesn't count the wait before anything is done, and estimates once the work moved 3 seconds", () => {
    const estimator = new WorkTimeEstimator(0);
    // Nothing for 5 seconds (e.g. waiting for a server's answer), then 10% a second
    for (let atMilliseconds = 250; atMilliseconds <= 8 * SECOND; atMilliseconds += 250) {
      estimator.noteProgress(Math.max(0, (atMilliseconds - 5 * SECOND) / 10_000), atMilliseconds);
      if (atMilliseconds === 7 * SECOND) {
        expect(estimator.readTimes(atMilliseconds).expectedEndAtMilliseconds).toBeNull();
      }
    }
    // 30% in the 3 seconds it moved: 7 seconds more, not 18.7 as by the 8 seconds since it began
    expect(estimator.readTimes(8 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(15 * SECOND, -2);
  });

  it("goes at once to a much earlier end, e.g. after a slow start", () => {
    const estimator = new WorkTimeEstimator(0);
    // 1% a second for 3 seconds, then 20% a second
    for (let atMilliseconds = 250; atMilliseconds <= 4 * SECOND; atMilliseconds += 250) {
      const fraction =
        atMilliseconds <= 3 * SECOND
          ? atMilliseconds / 100_000
          : 0.03 + (atMilliseconds - 3 * SECOND) / 5000;
      estimator.noteProgress(fraction, atMilliseconds);
      if (atMilliseconds === 3 * SECOND) {
        // About 97 seconds left at the first speed
        expect(estimator.readTimes(atMilliseconds).expectedEndAtMilliseconds).toBeGreaterThan(
          90 * SECOND,
        );
      }
    }
    // 23% done; the last 3.75 seconds' speed leaves about 12.7 seconds, taken at once
    expect(estimator.readTimes(4 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(
      16.7 * SECOND,
      -3,
    );
  });

  it("goes by the last 20 seconds' speed when the work speeds up", () => {
    const estimator = new WorkTimeEstimator(0);
    // 1% a second for 30 seconds, then 2% a second
    for (let atSeconds = 1; atSeconds <= 60; atSeconds++) {
      const fraction = atSeconds <= 30 ? atSeconds * 0.01 : 0.3 + (atSeconds - 30) * 0.02;
      estimator.noteProgress(fraction, atSeconds * SECOND);
      estimator.readTimes(atSeconds * SECOND);
    }
    // At 60 seconds 90% is done: 5 seconds left at the recent speed (6.7 at the speed since the start)
    expect(estimator.readTimes(60 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(65 * SECOND, -3);
  });

  it("moves the end later while the work is stuck", () => {
    const estimator = new WorkTimeEstimator(0);
    noteSteadily(estimator, 0.1, 5);
    const endWhenStuck = estimator.readTimes(5 * SECOND).expectedEndAtMilliseconds ?? 0;
    for (let atSeconds = 6; atSeconds < 40; atSeconds++) {
      estimator.readTimes(atSeconds * SECOND);
    }
    // Half done in 40 seconds would take as long again; the smoothed end follows a few seconds behind
    const endLater = estimator.readTimes(40 * SECOND).expectedEndAtMilliseconds ?? 0;
    expect(endWhenStuck).toBeCloseTo(10 * SECOND, -2);
    expect(endLater).toBeGreaterThan(65 * SECOND);
    expect(endLater).toBeLessThanOrEqual(80 * SECOND);
  });

  it("smooths a sudden change of speed instead of jumping to it", () => {
    const estimator = new WorkTimeEstimator(0);
    noteSteadily(estimator, 0.05, 10);
    const endBefore = estimator.readTimes(10 * SECOND).expectedEndAtMilliseconds ?? 0;
    // From 50% to 70% within a quarter second: the end measured anew is about 14.6 seconds
    estimator.noteProgress(0.7, 10.25 * SECOND);
    const endAfter = estimator.readTimes(10.25 * SECOND).expectedEndAtMilliseconds ?? 0;
    expect(endBefore).toBeCloseTo(20 * SECOND, -2);
    expect(endAfter).toBeLessThan(endBefore);
    expect(endAfter).toBeGreaterThan(19 * SECOND);
  });

  it("starts the estimate over when more work is added", () => {
    const estimator = new WorkTimeEstimator(0);
    noteSteadily(estimator, 0.1, 5);
    estimator.readTimes(5 * SECOND);
    estimator.noteProgress(0.25, 5.25 * SECOND);
    // 25% in 5.25 seconds, as measured anew: 15.75 seconds more
    expect(estimator.readTimes(5.25 * SECOND).expectedEndAtMilliseconds).toBeCloseTo(
      21 * SECOND,
      -2,
    );
  });

  it("counts earlier work in the time, not in the speed", () => {
    // Carries on at 60 seconds from 50%, which took 40 seconds before
    const estimator = new WorkTimeEstimator(60 * SECOND, 40 * SECOND);
    for (let atSeconds = 60; atSeconds <= 65; atSeconds++) {
      estimator.noteProgress(0.5 + (atSeconds - 60) * 0.05, atSeconds * SECOND);
    }
    const { startedAtMilliseconds, expectedEndAtMilliseconds } = estimator.readTimes(65 * SECOND);
    expect(startedAtMilliseconds).toBe(20 * SECOND);
    // 75% done, 5% a second: 5 seconds more
    expect(expectedEndAtMilliseconds).toBeCloseTo(70 * SECOND, -2);
  });

  it("ends when the work is done", () => {
    const estimator = new WorkTimeEstimator(0);
    noteSteadily(estimator, 0.1, 5);
    estimator.noteProgress(1, 8 * SECOND);
    expect(estimator.readTimes(9 * SECOND).expectedEndAtMilliseconds).toBe(8 * SECOND);
  });
});
