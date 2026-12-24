import { describe, expect, it } from "vitest";
import { mp3LibraryOrganizingSettingsSection } from "@shared/mp3-library/mp3-library-settings";
import {
  describeMp3LibraryFile,
  groupFilesByAlbum,
  type FoundSoundFile,
} from "./mp3-library-albums";

const ORGANIZING_SETTINGS = mp3LibraryOrganizingSettingsSection.defaults;

function found(relativePath: string, albumTag: string | null): FoundSoundFile {
  return { relativePath, sizeBytes: 1000, albumTag, titleTag: null, pageUrl: null };
}

function describeWithDefaultSettings(file: FoundSoundFile) {
  return describeMp3LibraryFile(file, ORGANIZING_SETTINGS);
}

describe("describeMp3LibraryFile", () => {
  it("names the file by its own name", () => {
    expect(describeWithDefaultSettings(found("Health\\19.12 Sleep.mp3", "Health")).name).toBe(
      "19.12 Sleep.mp3",
    );
  });

  it("tells what Organize would change in it", () => {
    expect(describeWithDefaultSettings(found("Health\\a.mp3", "Health")).plannedChanges).toBeNull();
    expect(describeWithDefaultSettings(found("Other\\a.mp3", "Health")).plannedChanges).toEqual({
      folderName: "Health",
      fileName: null,
      albumTag: null,
      titleTag: null,
    });
  });
});

describe("groupFilesByAlbum", () => {
  const group = (files: FoundSoundFile[]) =>
    groupFilesByAlbum(files.map(describeWithDefaultSettings)).map((album) => ({
      name: album.name,
      files: album.files.map((file) => file.name),
    }));

  it("groups by album tag, wherever the files lie", () => {
    expect(
      group([found("הרב אללוף 1.mp3", "הרב אללוף"), found("Rabbi\\הרב אללוף 2.mp3", "הרב אללוף")]),
    ).toEqual([{ name: "הרב אללוף", files: ["הרב אללוף 1.mp3", "הרב אללוף 2.mp3"] }]);
  });

  it("puts a file without an album tag under its folder's name", () => {
    expect(group([found("GYM\\b.mp3", null), found("GYM\\a.mp3", "GYM")])).toEqual([
      { name: "GYM", files: ["a.mp3", "b.mp3"] },
    ]);
  });

  it("takes the top folder's name for a file in a folder below it", () => {
    expect(group([found("GYM\\Old\\a.mp3", null)])).toEqual([{ name: "GYM", files: ["a.mp3"] }]);
  });

  it("puts files with neither an album tag nor a folder last, in no album", () => {
    expect(group([found("loose.mp3", null), found("Zebra\\a.mp3", "Zebra")])).toEqual([
      { name: "Zebra", files: ["a.mp3"] },
      { name: "", files: ["loose.mp3"] },
    ]);
  });

  it("makes album names that differ in letter case one album", () => {
    expect(group([found("x\\a.mp3", "Huberman Lab"), found("y\\b.mp3", "HUBERMAN LAB")])).toEqual([
      { name: "Huberman Lab", files: ["a.mp3", "b.mp3"] },
    ]);
  });

  it("orders albums and files by name, numbers by their value", () => {
    expect(
      group([found("b\\Ep 10.mp3", "B"), found("b\\Ep 2.mp3", "B"), found("a\\x.mp3", "A")]),
    ).toEqual([
      { name: "A", files: ["x.mp3"] },
      { name: "B", files: ["Ep 2.mp3", "Ep 10.mp3"] },
    ]);
  });
});
