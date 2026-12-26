import { describe, expect, it } from "vitest";
import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { listAlbumFiles, planCopies, type AlbumFile } from "./copy-plan";

/** A file of a library, by its path below the library's folder. */
function createFile(relativePath: string, changes: Partial<Mp3LibraryFile> = {}): Mp3LibraryFile {
  return {
    relativePath,
    name: relativePath.split("\\").at(-1) ?? relativePath,
    albumTag: null,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes: 1000,
    ...changes,
  };
}

/** A file of the given album, which its tag names. */
function createTaggedFile(
  albumName: string,
  relativePath: string,
  changes: Partial<Mp3LibraryFile> = {},
): AlbumFile {
  return { ...createFile(relativePath, { albumTag: albumName, ...changes }), albumName };
}

const SLEEP = createTaggedFile("Health", "Health\\Sleep.mp3");

/** The plan in short: the paths the copies get, and the names of the other files. */
function planShortly(files: readonly AlbumFile[], targetFiles: readonly AlbumFile[] = []) {
  const { copies, filesThere, filesLeftOut } = planCopies(files, targetFiles);
  return {
    copies: copies.map(({ targetRelativePath }) => targetRelativePath),
    filesThere: filesThere.map(({ name }) => name),
    filesLeftOut: filesLeftOut.map(({ name }) => name),
  };
}

const NOTHING = { copies: [], filesThere: [], filesLeftOut: [] };

describe("listAlbumFiles", () => {
  it("gives every file with its album", () => {
    const albums = [
      { name: "Health", files: [createFile("Health\\Sleep.mp3")] },
      { name: "", files: [createFile("Loose.mp3")] },
    ];
    expect(listAlbumFiles(albums).map(({ albumName, name }) => [albumName, name])).toEqual([
      ["Health", "Sleep.mp3"],
      ["", "Loose.mp3"],
    ]);
  });
});

describe("planCopies", () => {
  it("puts a file into its album's folder, wherever it lies in its own library", () => {
    const file = createTaggedFile("News: Morning", "Downloads\\Friday.mp3");
    expect(planShortly([file])).toEqual({ ...NOTHING, copies: ["News Morning\\Friday.mp3"] });
  });

  it("keeps the folder's name of a file without an album tag, which counts by it", () => {
    const folderName = `${"A long folder name ".repeat(6)}end`;
    const file = { ...createFile(`Podcasts\\${folderName}\\Friday.mp3`), albumName: folderName };
    expect(planShortly([file])).toEqual({ ...NOTHING, copies: [`${folderName}\\Friday.mp3`] });
  });

  it("puts a file of no album beside the folders", () => {
    const file = { ...createFile("Loose.mp3"), albumName: "" };
    expect(planShortly([file])).toEqual({ ...NOTHING, copies: ["Loose.mp3"] });
  });

  it("doesn't copy a file that is there already, also at another place", () => {
    const fileThere = createTaggedFile("HEALTH", "Old\\sleep.mp3");
    expect(planShortly([SLEEP], [fileThere])).toEqual({ ...NOTHING, filesThere: ["Sleep.mp3"] });
  });

  it("replaces a file of another size where it lies", () => {
    const fileThere = createTaggedFile("Health", "Old\\sleep.mp3", { sizeBytes: 7 });
    expect(planShortly([SLEEP], [fileThere])).toEqual({ ...NOTHING, copies: ["Old\\sleep.mp3"] });
  });

  it("leaves out a file whose place another file has", () => {
    const otherFile = createTaggedFile("Wellness", "HEALTH\\Sleep.mp3");
    expect(planShortly([SLEEP], [otherFile])).toEqual({ ...NOTHING, filesLeftOut: ["Sleep.mp3"] });
  });

  it("leaves out a file whose place an earlier one gets", () => {
    const files = [
      createTaggedFile("News: Morning", "a\\Friday.mp3"),
      createTaggedFile("News? Morning", "b\\Friday.mp3"),
    ];
    expect(planShortly(files)).toEqual({
      ...NOTHING,
      copies: ["News Morning\\Friday.mp3"],
      filesLeftOut: ["Friday.mp3"],
    });
  });

  it("copies the first of a file that is given twice", () => {
    const secondSleep = createTaggedFile("Health", "Old\\Sleep.mp3", { sizeBytes: 7 });
    expect(planShortly([SLEEP, secondSleep])).toEqual({
      ...NOTHING,
      copies: ["Health\\Sleep.mp3"],
      filesLeftOut: ["Sleep.mp3"],
    });
  });
});
