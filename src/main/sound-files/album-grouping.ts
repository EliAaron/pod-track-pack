import { toAlbumKey } from "@shared/mp3-library/album-key";
import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { compareAlbumNames, compareNames } from "@shared/mp3-library/name-order";
import { splitRelativePath } from "../files/windows-names";

/**
 * Returns the album a file counts in: its album tag, or without one the folder it lies in, directly below
 * the folder its path begins at; empty for a file with neither.
 */
export function findAlbumName(file: Pick<Mp3LibraryFile, "albumTag" | "relativePath">): string {
  if (file.albumTag !== null) {
    return file.albumTag;
  }
  const parts = splitRelativePath(file.relativePath);
  return parts.length > 1 ? (parts[0] ?? "") : "";
}

/**
 * Groups files into albums as MP3 players do: by album tag, a file without one under its folder's name.
 * Album names that differ only in letter case are one album, named as its first file has it. Albums and
 * their files are in the order of their names; the files in no album come last.
 */
export function groupFilesByAlbum(files: readonly Mp3LibraryFile[]): Mp3LibraryAlbum[] {
  const albumsByKey = new Map<string, Mp3LibraryAlbum>();
  for (const file of files) {
    const name = findAlbumName(file);
    const key = toAlbumKey(name);
    const album = albumsByKey.get(key) ?? { name, files: [] };
    album.files.push(file);
    albumsByKey.set(key, album);
  }
  const albums = [...albumsByKey.values()];
  for (const album of albums) {
    album.files.sort((first, second) => compareNames(first.name, second.name));
  }
  return albums.sort((first, second) => compareAlbumNames(first.name, second.name));
}
