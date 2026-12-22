import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";

/** One row of the MP3 library screen's list, as far as its moves are followed: an album's heading or a file. */
export interface Mp3LibraryListEntry {
  /** The row's id among the list's rows. */
  id: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
}

/** Returns the id of an album's heading row. */
export function getAlbumEntryId(album: Mp3LibraryAlbum): string {
  return `album:${album.name}`;
}

/** Returns the id of a file's row. */
export function getFileEntryId(file: Mp3LibraryFile): string {
  return `file:${file.relativePath}`;
}

/** Returns true while every file of the album is about to be deleted: its heading then leaves with them. */
export function isAlbumLeaving(album: Mp3LibraryAlbum, leavingPaths: ReadonlySet<string>): boolean {
  return album.files.every((file) => leavingPaths.has(file.relativePath));
}

/** Returns an album's rows in the order they show: its heading, then its files unless it is collapsed. */
export function listAlbumEntries(
  album: Mp3LibraryAlbum,
  leavingPaths: ReadonlySet<string>,
  isCollapsed: boolean,
): Mp3LibraryListEntry[] {
  const shownFiles = isCollapsed ? [] : album.files;
  return [
    { id: getAlbumEntryId(album), isLeaving: isAlbumLeaving(album, leavingPaths) },
    ...shownFiles.map((file) => ({
      id: getFileEntryId(file),
      isLeaving: leavingPaths.has(file.relativePath),
    })),
  ];
}
