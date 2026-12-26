import { describe, expect, it } from "vitest";
import { createSendWhenReadyMarks, markFiles } from "@shared/mp3-library/send-when-ready";
import type { ListedFile } from "@/mp3-library-lists/listed-file";
import { forecastRoom, measureToSendFiles, type ToSendSizes } from "./room-forecast";

function file(name: string, sizeBytes: number): ListedFile {
  return {
    relativePath: name,
    name,
    albumTag: null,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes,
  };
}

/** Measures three files to send, of 100, 50 and 30 bytes, some ticked and some sent automatically. */
function measure({
  ticked = [],
  automatic = [],
}: {
  ticked?: string[];
  automatic?: string[];
}): ToSendSizes {
  const files = [file("large", 100), file("middle", 50), file("small", 30)];
  const noMarks = createSendWhenReadyMarks(false);
  return measureToSendFiles(files, {
    tickedKeys: new Set(ticked),
    marks: markFiles(noMarks, { relativePaths: automatic, downloadIds: [] }, true),
    copyingFile: null,
  });
}

describe("forecastRoom before a sending", () => {
  it("counts all files while none is ticked, with the automatically sent ones as the next", () => {
    expect(forecastRoom(1000, measure({ automatic: ["middle"] }), null)).toEqual({
      nextBytes: 50,
      laterBytes: 130,
      after: { label: "After sending all", isEstimated: false, freeBytes: 820, missingBytes: 0 },
    });
  });

  it("counts the ticked files and the automatically sent ones, each once", () => {
    const sizes = measure({ ticked: ["large", "middle"], automatic: ["middle", "small"] });
    expect(forecastRoom(1000, sizes, null)).toEqual({
      nextBytes: 180,
      laterBytes: 0,
      after: {
        label: "After sending selected + automatic",
        isEstimated: false,
        freeBytes: 820,
        missingBytes: 0,
      },
    });
  });

  it("names the ticked files alone when no other file is sent automatically", () => {
    const sizes = measure({ ticked: ["large"], automatic: ["large"] });
    expect(forecastRoom(1000, sizes, null)).toMatchObject({
      nextBytes: 100,
      laterBytes: 80,
      after: { label: "After sending selected", freeBytes: 900 },
    });
  });

  it("fills the free space with the next files first, and tells what the counted ones miss", () => {
    expect(forecastRoom(120, measure({ automatic: ["middle"] }), null)).toMatchObject({
      nextBytes: 50,
      laterBytes: 70,
      after: { freeBytes: 0, missingBytes: 60 },
    });
    expect(forecastRoom(120, measure({ ticked: ["large"] }), null)).toMatchObject({
      nextBytes: 100,
      laterBytes: 20,
      after: { freeBytes: 20, missingBytes: 0 },
    });
  });

  it("tells no room after sending while there is nothing to send", () => {
    const nothing = { sizeBytes: 0, isEstimated: false };
    const sizes = {
      all: nothing,
      selected: null,
      automatic: nothing,
      selectedAndAutomatic: nothing,
    };
    expect(forecastRoom(1000, sizes, null)).toEqual({ nextBytes: 0, laterBytes: 0, after: null });
  });
});

describe("forecastRoom during a sending", () => {
  it("tells the same room after it however far the copying is", () => {
    // Two of the files are sent; the free space goes down by what is copied of them
    for (const copiedBytes of [0, 40, 149, 150]) {
      const forecast = forecastRoom(1000 - copiedBytes, measure({ ticked: ["small"] }), {
        copiedBytes,
        totalBytes: 150,
      });
      expect(forecast.nextBytes).toBe(150 - copiedBytes);
      expect(forecast.after).toEqual({
        label: "After sending",
        isEstimated: false,
        freeBytes: 850,
        missingBytes: 0,
      });
    }
  });
});
