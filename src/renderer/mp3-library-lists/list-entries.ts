import { getRowKey, type ListedAlbum, type ListedFile } from "./listed-file";

/** One row of a list, as far as its moves are followed: an album's heading, or a file. */
export interface ListEntry {
  /** The row's id among the list's rows. */
  id: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
}

/** Returns the id of an album's heading row. */
export function getAlbumEntryId(album: ListedAlbum): string {
  return `album:${album.name}`;
}

/** Returns the id of a file's row. */
export function getFileEntryId(file: ListedFile): string {
  return `file:${getRowKey(file)}`;
}

/** Returns true while every file of the albums is about to leave: their heading then leaves with them. */
export function areAllFilesLeaving(
  albums: readonly ListedAlbum[],
  leavingKeys: ReadonlySet<string>,
): boolean {
  return (
    leavingKeys.size > 0 &&
    albums.every((album) => album.files.every((file) => leavingKeys.has(getRowKey(file))))
  );
}

/** What of a list its rows depend on. */
interface ListRows {
  albums: readonly ListedAlbum[];
  /** The files whose rows fade out, by `getRowKey`. */
  leavingKeys: ReadonlySet<string>;
  /** The names of the albums whose files are hidden. */
  collapsedNames: ReadonlySet<string>;
}

/** Returns a list's rows in the order they show: each album's heading, then its files while it is open. */
export function listEntries({ albums, leavingKeys, collapsedNames }: ListRows): ListEntry[] {
  return albums.flatMap((album) => [
    { id: getAlbumEntryId(album), isLeaving: areAllFilesLeaving([album], leavingKeys) },
    ...(collapsedNames.has(album.name) ? [] : album.files).map((file) => ({
      id: getFileEntryId(file),
      isLeaving: leavingKeys.has(getRowKey(file)),
    })),
  ]);
}

/**
 * Returns the id of the row on which the copying of a file shows: the file's own row, or its album's
 * heading while the album is collapsed; null when the list doesn't have the file.
 *
 * @param copyingKey The copied file's row key (see `getRowKey`); null while none is copied.
 */
export function findCopyingEntryId(
  { albums, collapsedNames }: Pick<ListRows, "albums" | "collapsedNames">,
  copyingKey: string | null,
): string | null {
  for (const album of albums) {
    const file = album.files.find((albumFile) => getRowKey(albumFile) === copyingKey);
    if (file) {
      return collapsedNames.has(album.name) ? getAlbumEntryId(album) : getFileEntryId(file);
    }
  }
  return null;
}
