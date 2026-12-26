import { describe, expect, it } from "vitest";
import type { Mp3LibraryFile, WaitingFiles } from "@shared/mp3-library/mp3-library";
import { describeWaitingFilesDeletion } from "./waiting-files-deletion";

function file(relativePath: string): Mp3LibraryFile {
  return {
    relativePath,
    name: relativePath,
    albumTag: null,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes: 1,
  };
}

function waiting(...relativePaths: string[]): WaitingFiles {
  const files = relativePaths.map(file);
  return { count: files.length, sizeBytes: files.length, albums: [{ name: "Health", files }] };
}

/** Writes what becomes of the files, without the marks that keep a name's direction apart. */
function describePlainly(relativePaths: string[], libraries: Record<string, WaitingFiles>): string {
  return describeWaitingFilesDeletion(
    relativePaths.map(file),
    Object.entries(libraries).map(([name, waitingFiles]) => ({ name, waitingFiles })),
  ).replace(/[\u2066-\u2069]/g, "");
}

describe("describeWaitingFilesDeletion", () => {
  it("says that files no other library waits for go to the Recycle Bin", () => {
    expect(describePlainly(["one.mp3"], {})).toBe("Moved to the Recycle Bin without being sent.");
    expect(describePlainly(["one.mp3"], { Drive: waiting("two.mp3") })).toBe(
      "Moved to the Recycle Bin without being sent.",
    );
  });

  it("names the library that still gets the only one", () => {
    expect(describePlainly(["one.mp3"], { Drive: waiting("one.mp3") })).toBe(
      "Removed from this list only. Drive still gets it.",
    );
  });

  it("names the library that still gets all of them", () => {
    expect(
      describePlainly(["one.mp3", "two.mp3"], {
        Drive: waiting("one.mp3", "two.mp3", "three.mp3"),
        Card: waiting(),
      }),
    ).toBe("Removed from this list only. Drive still gets them.");
  });

  it("names every library that still gets some, where all of them still go somewhere", () => {
    expect(
      describePlainly(["one.mp3", "two.mp3"], {
        Drive: waiting("one.mp3"),
        Card: waiting("two.mp3"),
        Phone: waiting("one.mp3"),
      }),
    ).toBe("Removed from this list only. Drive, Card and Phone still get them.");
  });

  it("tells the ones that still go somewhere from the others", () => {
    expect(
      describePlainly(["one.mp3", "two.mp3", "three.mp3"], { Drive: waiting("one.mp3") }),
    ).toBe(
      "1 of them still goes to Drive. The others are moved to the Recycle Bin without being sent.",
    );
    expect(
      describePlainly(["one.mp3", "two.mp3", "three.mp3"], {
        Drive: waiting("one.mp3", "two.mp3"),
      }),
    ).toBe(
      "2 of them still go to Drive. The other is moved to the Recycle Bin without being sent.",
    );
  });
});
