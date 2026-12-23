import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";

/** The sections of the MP3 library screen's list: the files to send, and what is in the MP3 library. */
export type FileSectionId = "toSend" | "inLibrary";

/** One row of the list, as far as its moves are followed: a section's or an album's heading, or a file. */
export interface Mp3LibraryListEntry {
  /** The row's id among the list's rows. */
  id: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
}

/** Returns the id of a section's heading row. */
export function getSectionEntryId(sectionId: FileSectionId): string {
  return `${sectionId}:heading`;
}

/** Returns the id of an album's heading row. */
export function getAlbumEntryId(sectionId: FileSectionId, album: Mp3LibraryAlbum): string {
  return `${sectionId}:album:${album.name}`;
}

/** Returns the id of a file's row. */
export function getFileEntryId(sectionId: FileSectionId, file: Mp3LibraryFile): string {
  return `${sectionId}:file:${file.relativePath}`;
}

/** Returns true while every file of the albums is about to leave: their heading then leaves with them. */
export function areAllFilesLeaving(
  albums: readonly Mp3LibraryAlbum[],
  leavingPaths: ReadonlySet<string>,
): boolean {
  return (
    leavingPaths.size > 0 &&
    albums.every((album) => album.files.every((file) => leavingPaths.has(file.relativePath)))
  );
}

/** What of a section its rows depend on. */
interface SectionRows {
  sectionId: FileSectionId;
  albums: readonly Mp3LibraryAlbum[];
  /** The files whose rows fade out. */
  leavingPaths: ReadonlySet<string>;
  /** The names of the albums whose files are hidden. */
  collapsedNames: ReadonlySet<string>;
}

/** Returns a section's rows in the order they show: its heading, then each album's, collapsed or open. */
export function listSectionEntries({
  sectionId,
  albums,
  leavingPaths,
  collapsedNames,
}: SectionRows): Mp3LibraryListEntry[] {
  return [
    { id: getSectionEntryId(sectionId), isLeaving: areAllFilesLeaving(albums, leavingPaths) },
    ...albums.flatMap((album) => [
      {
        id: getAlbumEntryId(sectionId, album),
        isLeaving: areAllFilesLeaving([album], leavingPaths),
      },
      ...(collapsedNames.has(album.name) ? [] : album.files).map((file) => ({
        id: getFileEntryId(sectionId, file),
        isLeaving: leavingPaths.has(file.relativePath),
      })),
    ]),
  ];
}
