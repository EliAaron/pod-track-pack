import { describe, expect, it } from "vitest";
import { mp3LibraryOrganizingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import { describeMp3LibraryFile, type FoundSoundFile } from "./found-sound-file";

function describeWithDefaultSettings(relativePath: string, albumTag: string | null) {
  const file: FoundSoundFile = {
    relativePath,
    sizeBytes: 1000,
    albumTag,
    titleTag: null,
    pageUrl: null,
  };
  return describeMp3LibraryFile(file, mp3LibraryOrganizingSettingsSection.defaults);
}

describe("describeMp3LibraryFile", () => {
  it("names the file by its own name", () => {
    expect(describeWithDefaultSettings("Health\\19.12 Sleep.mp3", "Health").name).toBe(
      "19.12 Sleep.mp3",
    );
  });

  it("tells what Organize would change in it", () => {
    expect(describeWithDefaultSettings("Health\\a.mp3", "Health").plannedChanges).toBeNull();
    expect(describeWithDefaultSettings("Other\\a.mp3", "Health").plannedChanges).toEqual({
      folderName: "Health",
      fileName: null,
      albumTag: null,
      titleTag: null,
    });
  });
});
