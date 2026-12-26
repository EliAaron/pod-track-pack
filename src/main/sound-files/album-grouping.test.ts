import { describe, expect, it } from "vitest";
import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { splitRelativePath } from "../files/windows-names";
import { findAlbumName, groupFilesByAlbum } from "./album-grouping";

function createFile(relativePath: string, albumTag: string | null): Mp3LibraryFile {
  return {
    relativePath,
    name: splitRelativePath(relativePath).at(-1) ?? "",
    albumTag,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes: 1000,
  };
}

describe("findAlbumName", () => {
  it("goes by the album tag, then by the folder", () => {
    expect(findAlbumName(createFile("Rabbi\\a.mp3", "Health"))).toBe("Health");
    expect(findAlbumName(createFile("Rabbi\\a.mp3", null))).toBe("Rabbi");
  });

  it("gives no album for a loose file without a tag", () => {
    expect(findAlbumName(createFile("a.mp3", null))).toBe("");
  });
});

describe("groupFilesByAlbum", () => {
  const group = (files: Mp3LibraryFile[]) =>
    groupFilesByAlbum(files).map((album) => ({
      name: album.name,
      files: album.files.map((file) => file.name),
    }));

  it("groups by album tag, wherever the files lie", () => {
    expect(
      group([
        createFile("הרב אללוף 1.mp3", "הרב אללוף"),
        createFile("Rabbi\\הרב אללוף 2.mp3", "הרב אללוף"),
      ]),
    ).toEqual([{ name: "הרב אללוף", files: ["הרב אללוף 1.mp3", "הרב אללוף 2.mp3"] }]);
  });

  it("puts a file without an album tag under its folder's name", () => {
    expect(group([createFile("GYM\\b.mp3", null), createFile("GYM\\a.mp3", "GYM")])).toEqual([
      { name: "GYM", files: ["a.mp3", "b.mp3"] },
    ]);
  });

  it("takes the top folder's name for a file in a folder below it", () => {
    expect(group([createFile("GYM\\Old\\a.mp3", null)])).toEqual([
      { name: "GYM", files: ["a.mp3"] },
    ]);
  });

  it("puts files with neither an album tag nor a folder last, in no album", () => {
    expect(group([createFile("loose.mp3", null), createFile("Zebra\\a.mp3", "Zebra")])).toEqual([
      { name: "Zebra", files: ["a.mp3"] },
      { name: "", files: ["loose.mp3"] },
    ]);
  });

  it("makes album names that differ in letter case one album", () => {
    expect(
      group([createFile("x\\a.mp3", "Huberman Lab"), createFile("y\\b.mp3", "HUBERMAN LAB")]),
    ).toEqual([{ name: "Huberman Lab", files: ["a.mp3", "b.mp3"] }]);
  });

  it("orders albums and files by name, numbers by their value", () => {
    expect(
      group([
        createFile("b\\Ep 10.mp3", "B"),
        createFile("b\\Ep 2.mp3", "B"),
        createFile("a\\x.mp3", "A"),
      ]),
    ).toEqual([
      { name: "A", files: ["x.mp3"] },
      { name: "B", files: ["Ep 2.mp3", "Ep 10.mp3"] },
    ]);
  });
});
