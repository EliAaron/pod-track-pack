import { describe, expect, it } from "vitest";
import { measureFilesToSend, planRoomAfterSending } from "./room-after-sending";

const waiting = (relativePath: string, sizeBytes: number) => ({ relativePath, sizeBytes });
const coming = (state: "fetching" | "failed", estimatedSizeBytes: number | null) => ({
  relativePath: "",
  sizeBytes: 0,
  download: { state, estimatedSizeBytes },
});

describe("measureFilesToSend", () => {
  it("adds the waiting files up exactly", () => {
    const size = measureFilesToSend([waiting("a", 100), waiting("b", 50)], null);
    expect(size).toEqual({ sizeBytes: 150, isEstimated: false });
  });

  it("counts downloads by their estimates, and failed ones not at all", () => {
    const files = [waiting("a", 100), coming("fetching", 40), coming("failed", 70)];
    expect(measureFilesToSend(files, null)).toEqual({ sizeBytes: 140, isEstimated: true });
    expect(measureFilesToSend([coming("failed", 70)], null)).toEqual({
      sizeBytes: 0,
      isEstimated: false,
    });
  });

  it("is an estimate also when a download's size isn't known", () => {
    expect(measureFilesToSend([coming("fetching", null)], null).isEstimated).toBe(true);
  });

  it("leaves out what is already copied of the file being copied", () => {
    const files = [waiting("a", 100), waiting("b", 50)];
    const size = measureFilesToSend(files, { relativePath: "a", copiedBytes: 30 });
    expect(size.sizeBytes).toBe(120);
  });
});

describe("planRoomAfterSending", () => {
  it("fits files up to the last free byte", () => {
    expect(planRoomAfterSending(300, 120)).toEqual({ freeBytes: 180, missingBytes: 0 });
    expect(planRoomAfterSending(300, 300)).toEqual({ freeBytes: 0, missingBytes: 0 });
  });

  it("tells how much is missing for files that don't fit", () => {
    expect(planRoomAfterSending(300, 350)).toEqual({ freeBytes: 0, missingBytes: 50 });
  });
});
