import { describe, expect, it } from "vitest";
import type { Download, DownloadState } from "@shared/downloads/download";
import { DownloadBatch } from "./download-batch";

const createDownload = (
  id: string,
  state: DownloadState,
  fetchedFraction: number | null = null,
): Download => ({
  id,
  form: "sound",
  episodeKey: id,
  channelId: null,
  title: id,
  albumName: "Album",
  videoQualityLabel: null,
  state,
  fetchedFraction,
  receivedBytes: 0,
  totalBytes: null,
  convertedFraction: null,
  failureReason: null,
  filePath: null,
});

describe("DownloadBatch", () => {
  it("averages its downloads, each fetched halfway", () => {
    const batch = new DownloadBatch();
    batch.join("a", false);
    batch.join("b", true);
    expect(
      batch.readDoneFraction([createDownload("a", "fetching", 1), createDownload("b", "waiting")]),
    ).toBeCloseTo(0.25);
  });

  it("keeps a finished download counted as done, so the fraction doesn't drop", () => {
    const batch = new DownloadBatch();
    batch.join("a", false);
    batch.join("b", true);
    const before = batch.readDoneFraction([
      createDownload("a", "converting", 1),
      createDownload("b", "fetching", 0.5),
    ]);
    batch.noteEnded(createDownload("a", "finished", 1));
    const after = batch.readDoneFraction([
      createDownload("a", "finished", 1),
      createDownload("b", "fetching", 0.5),
    ]);
    expect(before).toBeCloseTo(0.375);
    expect(after).toBeCloseTo(0.625);
  });

  it("leaves out a download that failed or was cancelled", () => {
    const batch = new DownloadBatch();
    batch.join("a", false);
    batch.join("b", true);
    batch.noteEnded(createDownload("a", "failed"));
    expect(batch.readDoneFraction([createDownload("b", "fetching", 0.4)])).toBeCloseTo(0.2);
  });

  it("starts over with a download asked for while none was going", () => {
    const batch = new DownloadBatch();
    batch.join("a", false);
    batch.noteEnded(createDownload("a", "finished", 1));
    expect(batch.readDoneFraction([createDownload("a", "finished", 1)])).toBeNull();
    batch.join("b", false);
    expect(batch.readDoneFraction([createDownload("b", "waiting")])).toBe(0);
  });
});
