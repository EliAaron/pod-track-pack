import { describe, expect, it } from "vitest";
import type { Download } from "./download";
import { readDownloadDoneFraction } from "./download-progress";

type ProgressFields = Pick<Download, "form" | "state" | "fetchedFraction" | "convertedFraction">;

const sound = (changes: Partial<ProgressFields>): ProgressFields => ({
  form: "sound",
  state: "fetching",
  fetchedFraction: null,
  convertedFraction: null,
  ...changes,
});

describe("readDownloadDoneFraction", () => {
  it("counts a sound's fetching as the first half and its converting as the second", () => {
    expect(readDownloadDoneFraction(sound({ fetchedFraction: 0.6 }))).toBeCloseTo(0.3);
    expect(
      readDownloadDoneFraction(
        sound({ state: "converting", fetchedFraction: 1, convertedFraction: 0.4 }),
      ),
    ).toBeCloseTo(0.7);
  });

  it("doesn't go back when fetching ends and converting starts", () => {
    const fetched = readDownloadDoneFraction(sound({ fetchedFraction: 1 }));
    const convertingStarted = readDownloadDoneFraction(
      sound({ state: "converting", fetchedFraction: 1 }),
    );
    expect(fetched).toBe(0.5);
    expect(convertingStarted).toBe(0.5);
  });

  it("adds converting that goes on while the sound arrives", () => {
    expect(
      readDownloadDoneFraction(sound({ fetchedFraction: 0.8, convertedFraction: 0.7 })),
    ).toBeCloseTo(0.75);
  });

  it("can't tell while the fetched size isn't known", () => {
    expect(readDownloadDoneFraction(sound({ fetchedFraction: null }))).toBeNull();
  });

  it("counts a video's fetching as nine tenths and the joining of its picture and sound as the rest", () => {
    const video = sound({ form: "video", fetchedFraction: 0.6 });
    expect(readDownloadDoneFraction(video)).toBeCloseTo(0.54);
    expect(readDownloadDoneFraction({ ...video, state: "converting" })).toBeCloseTo(0.9);
    expect(
      readDownloadDoneFraction({ ...video, state: "converting", convertedFraction: 0.5 }),
    ).toBeCloseTo(0.95);
  });

  it("starts at nothing, ends at all, and tells nothing of a download that ended without its file", () => {
    expect(readDownloadDoneFraction(sound({ state: "waiting" }))).toBe(0);
    expect(readDownloadDoneFraction(sound({ state: "finished", fetchedFraction: 1 }))).toBe(1);
    expect(readDownloadDoneFraction(sound({ state: "failed", fetchedFraction: 0.5 }))).toBeNull();
    expect(readDownloadDoneFraction(sound({ state: "cancelled" }))).toBeNull();
    expect(readDownloadDoneFraction(sound({ state: "held" }))).toBeNull();
  });

  it("keeps a paused download, and one waiting to continue, as far as it was", () => {
    const progress = { fetchedFraction: 0.6, convertedFraction: 0.4 };
    expect(readDownloadDoneFraction(sound({ state: "paused", ...progress }))).toBeCloseTo(0.5);
    expect(readDownloadDoneFraction(sound({ state: "waiting", ...progress }))).toBeCloseTo(0.5);
  });
});
