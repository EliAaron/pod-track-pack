import { describe, expect, it } from "vitest";
import {
  advanceReading,
  getOlderPart,
  LATEST_PART,
  readReadingState,
  toListState,
  type ReadingState,
} from "./kolel-list-parts";

/** Reads a part of a list of the given length, as Kolel would give it. */
function readPart(
  previous: ReadingState | null,
  part: { startIndex: number; count: number },
  totalCount: number,
): ReadingState {
  const listedCount = Math.min(part.count, Math.max(0, totalCount - part.startIndex));
  return advanceReading(previous, { startIndex: part.startIndex, listedCount, totalCount });
}

describe("reading a channel's list in parts", () => {
  it("reads a short list whole at once", () => {
    expect(readPart(null, LATEST_PART, 228)).toEqual({ totalCount: 228, unreadCount: 0 });
  });

  it("goes down a long list to its end, each part overlapping the one before", () => {
    let reading = readPart(null, LATEST_PART, 700);
    expect(reading.unreadCount).toBe(400);
    expect(getOlderPart(reading).startIndex).toBe(280);
    reading = readPart(reading, getOlderPart(reading), 700);
    expect(reading.unreadCount).toBe(120);
    reading = readPart(reading, getOlderPart(reading), 700);
    expect(reading.unreadCount).toBe(0);
  });

  it("goes on from the same video after new ones were added", () => {
    const firstReading = readPart(null, LATEST_PART, 700);
    const laterReading = readPart(firstReading, LATEST_PART, 710);
    expect(laterReading).toEqual({ totalCount: 710, unreadCount: 400 });
    expect(getOlderPart(laterReading).startIndex).toBe(290);
  });

  it("stays at the end once it was reached", () => {
    const wholeReading: ReadingState = { totalCount: 700, unreadCount: 0 };
    expect(readPart(wholeReading, LATEST_PART, 701)).toEqual({ totalCount: 701, unreadCount: 0 });
  });

  it("keeps its state with the source's list, and knows when there is none", () => {
    const reading: ReadingState = { totalCount: 700, unreadCount: 400 };
    expect(readReadingState(toListState(reading))).toEqual(reading);
    expect(readReadingState({})).toBeNull();
  });
});
