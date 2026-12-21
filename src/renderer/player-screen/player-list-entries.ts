import type { PlayerAlbum, PlayerFile } from "@shared/player/player";

/** One row of the Player screen's list, as far as its moves are followed: an album's heading or a file. */
export interface PlayerListEntry {
  /** The row's id among the list's rows. */
  id: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
}

/** Returns the id of an album's heading row. */
export function getAlbumEntryId(album: PlayerAlbum): string {
  return `album:${album.name}`;
}

/** Returns the id of a file's row. */
export function getFileEntryId(file: PlayerFile): string {
  return `file:${file.relativePath}`;
}

/** Returns true while every file of the album is about to be deleted: its heading then leaves with them. */
export function isAlbumLeaving(album: PlayerAlbum, leavingPaths: ReadonlySet<string>): boolean {
  return album.files.every((file) => leavingPaths.has(file.relativePath));
}

/** Returns an album's rows in the order they show: its heading, then its files unless it is collapsed. */
export function listAlbumEntries(
  album: PlayerAlbum,
  leavingPaths: ReadonlySet<string>,
  isCollapsed: boolean,
): PlayerListEntry[] {
  const shownFiles = isCollapsed ? [] : album.files;
  return [
    { id: getAlbumEntryId(album), isLeaving: isAlbumLeaving(album, leavingPaths) },
    ...shownFiles.map((file) => ({
      id: getFileEntryId(file),
      isLeaving: leavingPaths.has(file.relativePath),
    })),
  ];
}
