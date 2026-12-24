import { getRowKey, type ListedAlbum, type ListedFile } from "./listed-file";

/** The lists of the MP3 library screen: the files to send, and what is in the MP3 library. */
export type FileSectionId = "toSend" | "inLibrary";

/** One row of a list, as far as its moves are followed: an album's heading, or a file. */
export interface Mp3LibraryListEntry {
  /** The row's id among the list's rows. */
  id: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
}

/** Returns the id of an album's heading row. */
export function getAlbumEntryId(sectionId: FileSectionId, album: ListedAlbum): string {
  return `${sectionId}:album:${album.name}`;
}

/** Returns the id of a file's row. */
export function getFileEntryId(sectionId: FileSectionId, file: ListedFile): string {
  return `${sectionId}:file:${getRowKey(file)}`;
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
  sectionId: FileSectionId;
  albums: readonly ListedAlbum[];
  /** The files whose rows fade out, by `getRowKey`. */
  leavingKeys: ReadonlySet<string>;
  /** The names of the albums whose files are hidden. */
  collapsedNames: ReadonlySet<string>;
}

/** Returns a list's rows in the order they show: each album's heading, then its files while it is open. */
export function listSectionEntries({
  sectionId,
  albums,
  leavingKeys,
  collapsedNames,
}: ListRows): Mp3LibraryListEntry[] {
  return albums.flatMap((album) => [
    {
      id: getAlbumEntryId(sectionId, album),
      isLeaving: areAllFilesLeaving([album], leavingKeys),
    },
    ...(collapsedNames.has(album.name) ? [] : album.files).map((file) => ({
      id: getFileEntryId(sectionId, file),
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
  { sectionId, albums, collapsedNames }: Omit<ListRows, "leavingKeys">,
  copyingKey: string | null,
): string | null {
  for (const album of albums) {
    const file = album.files.find((albumFile) => getRowKey(albumFile) === copyingKey);
    if (file) {
      return collapsedNames.has(album.name)
        ? getAlbumEntryId(sectionId, album)
        : getFileEntryId(sectionId, file);
    }
  }
  return null;
}
