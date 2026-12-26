import { compareAlbumNames, compareNames } from "@shared/mp3-library/name-order";
import { toAlbumKey } from "@shared/mp3-library/album-key";
import type { ListedAlbum, ListedFile } from "./listed-file";

/** A file to show in one of the MP3 library screen's lists, with the album it counts in. */
export interface AlbumFile {
  albumName: string;
  file: ListedFile;
}

/**
 * Returns the albums with the files added where a list has files of their names: each in its album
 * (letter case aside), a new album where it has none yet, in the list's order of albums and files. The
 * given albums stay as they are.
 */
export function addFilesToAlbums(
  albums: readonly ListedAlbum[],
  addedFiles: readonly AlbumFile[],
): readonly ListedAlbum[] {
  if (addedFiles.length === 0) {
    return albums;
  }
  const albumsByKey = new Map(
    albums.map((album) => [toAlbumKey(album.name), { ...album, files: [...album.files] }]),
  );
  for (const { albumName, file } of addedFiles) {
    const key = toAlbumKey(albumName);
    const album = albumsByKey.get(key) ?? { name: albumName, files: [] };
    album.files.push(file);
    album.files.sort((first, second) => compareNames(first.name, second.name));
    albumsByKey.set(key, album);
  }
  return [...albumsByKey.values()].sort((first, second) =>
    compareAlbumNames(first.name, second.name),
  );
}
