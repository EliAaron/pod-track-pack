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
  pageUrl: null,
  albumName: "Album",
  chosenLibraryIds: null,
  qualityLabel: null,
  estimatedSizeBytes: null,
  state,
  fetchedFraction,
  receivedBytes: 0,
  totalBytes: null,
  convertedFraction: null,
  fetchSpeedBytesPerSecond: null,
  times: null,
  endedAtMilliseconds: null,
  failureReason: null,
  retryAtMilliseconds: null,
  filePath: null,
});

describe("DownloadBatch", () => {
  it("averages its downloads, each fetched halfway", () => {
    const batch = new DownloadBatch();
    batch.join("a", 0);
    batch.join("b", 0);
    const progress = batch.readProgress(
      [createDownload("a", "fetching", 1), createDownload("b", "waiting")],
      1000,
    );
    expect(progress?.doneFraction).toBeCloseTo(0.25);
  });

  it("keeps a finished download counted as done, so the fraction doesn't drop", () => {
    const batch = new DownloadBatch();
    batch.join("a", 0);
    batch.join("b", 0);
    const before = batch.readProgress(
      [createDownload("a", "converting", 1), createDownload("b", "fetching", 0.5)],
      1000,
    );
    batch.noteEnded(createDownload("a", "finished", 1));
    const after = batch.readProgress(
      [createDownload("a", "finished", 1), createDownload("b", "fetching", 0.5)],
      2000,
    );
    expect(before?.doneFraction).toBeCloseTo(0.375);
    expect(after?.doneFraction).toBeCloseTo(0.625);
  });

  it("leaves out a download that failed or was cancelled", () => {
    const batch = new DownloadBatch();
    batch.join("a", 0);
    batch.join("b", 0);
    batch.noteEnded(createDownload("a", "failed"));
    const progress = batch.readProgress([createDownload("b", "fetching", 0.4)], 1000);
    expect(progress?.doneFraction).toBeCloseTo(0.2);
  });

  it("carries on with its paused downloads, without the time all of them were paused", () => {
    const batch = new DownloadBatch();
    batch.join("a", 0);
    batch.join("b", 0);
    batch.noteEnded(createDownload("a", "finished", 1));
    batch.notePaused("b", 5000);
    expect(batch.readProgress([createDownload("b", "paused", 0.5)], 6000)).toBeNull();

    batch.join("b", 60_000);
    const progress = batch.readProgress([createDownload("b", "waiting", 0.5)], 60_000);
    // The finished one still counts, and 5 of its seconds have passed
    expect(progress?.doneFraction).toBeCloseTo(0.625);
    expect(progress?.times.startedAtMilliseconds).toBe(55_000);
  });

  it("starts anew with another download, its paused ones left out", () => {
    const batch = new DownloadBatch();
    batch.join("a", 0);
    batch.notePaused("a", 5000);
    batch.join("b", 60_000);
    const downloads = [createDownload("a", "paused", 0.5), createDownload("b", "waiting")];
    expect(batch.readProgress(downloads, 60_000)).toEqual({
      doneFraction: 0,
      times: { startedAtMilliseconds: 60_000, expectedEndAtMilliseconds: null },
    });
  });

  it("starts over with a download asked for while none was going, and its times with it", () => {
    const batch = new DownloadBatch();
    batch.join("a", 0);
    batch.noteEnded(createDownload("a", "finished", 1));
    expect(batch.readProgress([createDownload("a", "finished", 1)], 1000)).toBeNull();
    batch.join("b", 5000);
    expect(batch.readProgress([createDownload("b", "waiting")], 6000)).toEqual({
      doneFraction: 0,
      times: { startedAtMilliseconds: 5000, expectedEndAtMilliseconds: null },
    });
  });
});
