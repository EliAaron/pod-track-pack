import { describe, expect, it } from "vitest";
import type {
  ArrivedFile,
  CopyingFile,
  Mp3LibraryAlbum,
  Mp3LibraryFile,
} from "@shared/mp3-library/mp3-library";
import { listArrivingFiles } from "./arriving-files";

function file(albumName: string, name: string): Mp3LibraryFile {
  return {
    relativePath: `${albumName}\\${name}`,
    name,
    albumTag: albumName,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes: 1000,
  };
}

function album(name: string, ...fileNames: string[]): Mp3LibraryAlbum {
  return { name, files: fileNames.map((fileName) => file(name, fileName)) };
}

function comingIn(albumName: string, name: string) {
  return {
    sourceLibraryId: null,
    sourceRelativePath: `Waiting ${albumName}\\${name}`,
    relativePath: `${albumName}\\${name}`,
    name,
    albumName,
    sizeBytes: 1000,
  };
}

function arrived(albumName: string, name: string, arrivedAtRevision: number): ArrivedFile {
  return { ...comingIn(albumName, name), arrivedAtRevision };
}

function copying(albumName: string, name: string): CopyingFile {
  return { ...comingIn(albumName, name), copiedBytes: 400 };
}

describe("listArrivingFiles", () => {
  const facts = {
    libraryAlbums: [album("Health", "01.12 Sleep.mp3")],
    readAtRevision: 5,
    copyingFile: null,
    arrivedFiles: [],
  };

  it("has nothing while no file is copied", () => {
    expect(listArrivingFiles(facts)).toEqual([]);
  });

  it("has the file being copied, at the place it gets in its album", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      copyingFile: copying("Health", "02.12 Food.mp3"),
    });
    expect(arrivingFiles).toEqual([
      { albumName: "Health", file: { ...file("Health", "02.12 Food.mp3"), albumTag: null } },
    ]);
  });

  it("leaves out a copied file that replaces one of the list", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      copyingFile: copying("Health", "01.12 Sleep.mp3"),
    });
    expect(arrivingFiles).toEqual([]);
  });

  it("keeps a copied file until the list was read after it arrived", () => {
    const arrivedFiles = [arrived("Health", "02.12 Food.mp3", 6)];
    expect(
      listArrivingFiles({ ...facts, arrivedFiles }).map(({ file: arriving }) => arriving.name),
    ).toEqual(["02.12 Food.mp3"]);
    // Read again, with the file: it is the list's own now
    const readAlbums = [album("Health", "01.12 Sleep.mp3", "02.12 Food.mp3")];
    expect(
      listArrivingFiles({ ...facts, arrivedFiles, libraryAlbums: readAlbums, readAtRevision: 6 }),
    ).toEqual([]);
  });

  it("doesn't bring back a copied file that a later reading doesn't have", () => {
    const arrivedFiles = [arrived("Health", "02.12 Food.mp3", 6)];
    expect(listArrivingFiles({ ...facts, arrivedFiles, readAtRevision: 7 })).toEqual([]);
  });

  it("shows a copied file once while it is still named as the one being copied", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      copyingFile: copying("Health", "02.12 Food.mp3"),
      arrivedFiles: [arrived("Health", "02.12 Food.mp3", 6)],
    });
    expect(arrivingFiles).toHaveLength(1);
  });

  it("has the arrived files before the one being copied", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      copyingFile: copying("News", "03.12 Today.mp3"),
      arrivedFiles: [arrived("Health", "02.12 Food.mp3", 6)],
    });
    expect(arrivingFiles.map(({ file: arriving }) => arriving.name)).toEqual([
      "02.12 Food.mp3",
      "03.12 Today.mp3",
    ]);
  });
});
