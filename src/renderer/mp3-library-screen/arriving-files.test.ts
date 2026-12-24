import { describe, expect, it } from "vitest";
import type { Mp3LibraryAlbum, Mp3LibraryFile, SentFile } from "@shared/mp3-library/mp3-library";
import { listArrivingFiles } from "./arriving-files";

function file(albumFolderName: string, name: string): Mp3LibraryFile {
  return {
    relativePath: `${albumFolderName}\\${name}`,
    name,
    albumTag: albumFolderName,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes: 1000,
  };
}

function album(name: string, ...fileNames: string[]): Mp3LibraryAlbum {
  return { name, files: fileNames.map((fileName) => file(name, fileName)) };
}

function sent(albumName: string, name: string, sentAtRevision: number): SentFile {
  return {
    relativePath: `${albumName}\\${name}`,
    name,
    albumName,
    sizeBytes: 1000,
    sentAtRevision,
  };
}

function copying(albumFolderName: string, name: string) {
  return { relativePath: `${albumFolderName}\\${name}`, sizeBytes: 1000, copiedBytes: 400 };
}

describe("listArrivingFiles", () => {
  const facts = {
    libraryAlbums: [album("Health", "01.12 Sleep.mp3")],
    readAtRevision: 5,
    waitingAlbums: [album("Health", "02.12 Food.mp3"), album("News", "03.12 Today.mp3")],
    copyingFile: null,
    sentFiles: [],
  };

  it("has nothing while no file is sent", () => {
    expect(listArrivingFiles(facts)).toEqual([]);
  });

  it("has the file being copied, in the album the waiting files show it in", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      copyingFile: copying("Health", "02.12 Food.mp3"),
    });
    expect(arrivingFiles).toEqual([
      { albumName: "Health", file: file("Health", "02.12 Food.mp3") },
    ]);
  });

  it("leaves out a copied file that replaces one of the list", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      waitingAlbums: [album("Health", "01.12 Sleep.mp3")],
      copyingFile: copying("Health", "01.12 Sleep.mp3"),
    });
    expect(arrivingFiles).toEqual([]);
  });

  it("keeps a sent file until the list was read after it was sent", () => {
    const sentFiles = [sent("Health", "02.12 Food.mp3", 6)];
    expect(
      listArrivingFiles({ ...facts, sentFiles }).map(({ file: arriving }) => arriving.name),
    ).toEqual(["02.12 Food.mp3"]);
    // Read again, with the file: it is the list's own now
    const readAlbums = [album("Health", "01.12 Sleep.mp3", "02.12 Food.mp3")];
    expect(
      listArrivingFiles({ ...facts, sentFiles, libraryAlbums: readAlbums, readAtRevision: 6 }),
    ).toEqual([]);
  });

  it("doesn't bring back a sent file that a later reading doesn't have", () => {
    const sentFiles = [sent("Health", "02.12 Food.mp3", 6)];
    expect(listArrivingFiles({ ...facts, sentFiles, readAtRevision: 7 })).toEqual([]);
  });

  it("shows a sent file once while it is still named as the one being copied", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      copyingFile: copying("Health", "02.12 Food.mp3"),
      sentFiles: [sent("Health", "02.12 Food.mp3", 6)],
    });
    expect(arrivingFiles).toHaveLength(1);
  });

  it("has the sent files before the one being copied", () => {
    const arrivingFiles = listArrivingFiles({
      ...facts,
      waitingAlbums: [album("News", "03.12 Today.mp3")],
      copyingFile: copying("News", "03.12 Today.mp3"),
      sentFiles: [sent("Health", "02.12 Food.mp3", 6)],
    });
    expect(arrivingFiles.map(({ file: arriving }) => arriving.name)).toEqual([
      "02.12 Food.mp3",
      "03.12 Today.mp3",
    ]);
  });
});
