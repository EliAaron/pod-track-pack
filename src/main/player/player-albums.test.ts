import { describe, expect, it } from "vitest";
import { describePlayerFile, groupFilesByAlbum, type FoundSoundFile } from "./player-albums";

function found(relativePath: string, albumTag: string | null): FoundSoundFile {
  return { relativePath, sizeBytes: 1000, albumTag };
}

describe("describePlayerFile", () => {
  it("names the file by its own name", () => {
    expect(describePlayerFile(found("Health\\2026-12-19 Sleep.mp3", "Health")).name).toBe(
      "2026-12-19 Sleep.mp3",
    );
  });

  it("finds a file in its album's folder in place", () => {
    expect(describePlayerFile(found("Health\\a.mp3", "Health")).isMisplaced).toBe(false);
  });

  it("doesn't tell letter case apart, as Windows doesn't", () => {
    expect(describePlayerFile(found("health\\a.mp3", "Health")).isMisplaced).toBe(false);
  });

  it("finds a file directly in the player's folder misplaced when it has an album tag", () => {
    expect(describePlayerFile(found("הרב אללוף.mp3", "הרב אללוף")).isMisplaced).toBe(true);
  });

  it("finds a file in another folder, or a folder below its album's, misplaced", () => {
    expect(describePlayerFile(found("Other\\a.mp3", "Health")).isMisplaced).toBe(true);
    expect(describePlayerFile(found("Health\\Old\\a.mp3", "Health")).isMisplaced).toBe(true);
  });

  it("compares with the album's name as made safe for a folder", () => {
    expect(describePlayerFile(found("News Today\\a.mp3", "News: Today")).isMisplaced).toBe(false);
  });

  it("never finds a file without an album tag misplaced", () => {
    expect(describePlayerFile(found("a.mp3", null)).isMisplaced).toBe(false);
    expect(describePlayerFile(found("Health\\a.mp3", null)).isMisplaced).toBe(false);
  });
});

describe("groupFilesByAlbum", () => {
  const group = (files: FoundSoundFile[]) =>
    groupFilesByAlbum(files.map(describePlayerFile)).map((album) => ({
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
