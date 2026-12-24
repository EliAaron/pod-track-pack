import { describe, expect, it } from "vitest";
import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { addFilesToAlbums } from "./album-files";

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

function listPaths(albums: readonly Mp3LibraryAlbum[]): string[] {
  return albums.flatMap((listedAlbum) => listedAlbum.files.map((listed) => listed.relativePath));
}

describe("addFilesToAlbums", () => {
  const albums = [album("Health", "01.12 Sleep.mp3", "10.12 Run.mp3"), album("", "loose.mp3")];

  it("returns the same albums when nothing is added", () => {
    expect(addFilesToAlbums(albums, [])).toBe(albums);
  });

  it("puts a file at its place by name in its album, numbers by their value", () => {
    const merged = addFilesToAlbums(albums, [
      { albumName: "Health", file: file("Health", "2.12 Food.mp3") },
    ]);
    expect(listPaths(merged)).toEqual([
      "Health\\01.12 Sleep.mp3",
      "Health\\2.12 Food.mp3",
      "Health\\10.12 Run.mp3",
      "\\loose.mp3",
    ]);
    // The albums given stay as they were
    expect(albums[0]?.files).toHaveLength(2);
  });

  it("finds the album without regard to letter case", () => {
    const merged = addFilesToAlbums(albums, [
      { albumName: "HEALTH", file: file("HEALTH", "05.12 Food.mp3") },
    ]);
    expect(merged.map((merge) => merge.name)).toEqual(["Health", ""]);
    expect(merged[0]?.files).toHaveLength(3);
  });

  it("opens a new album at its place by name, before the files in no album", () => {
    const merged = addFilesToAlbums(albums, [
      { albumName: "News", file: file("News", "03.12 Today.mp3") },
      { albumName: "Art", file: file("Art", "04.12 Paint.mp3") },
    ]);
    expect(merged.map((merge) => merge.name)).toEqual(["Art", "Health", "News", ""]);
  });
});
