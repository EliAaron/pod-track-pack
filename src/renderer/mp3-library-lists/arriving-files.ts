import type { ArrivedFile, CopyingFile, Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import type { AlbumFile } from "./album-files";

/** What tells which files are arriving in an MP3 library. */
interface ArrivalFacts {
  /** What is in the library, as last read. */
  libraryAlbums: readonly Mp3LibraryAlbum[];
  /** The status's `contentRevision` that the reading is at least as new as. */
  readAtRevision: number;
  /** The file that is copied into the library now; null while none is. */
  copyingFile: CopyingFile | null;
  /** The files that the last copying brought into the library. */
  arrivedFiles: readonly ArrivedFile[];
}

/**
 * Returns the files to show in an MP3 library's list ahead of their arrival there: the ones that were
 * copied since the list was read, then the one being copied. A file the list has already (one being
 * replaced too) isn't one of them, nor is a copied file that a later reading doesn't have (it was deleted
 * since).
 */
export function listArrivingFiles({
  libraryAlbums,
  readAtRevision,
  copyingFile,
  arrivedFiles,
}: ArrivalFacts): AlbumFile[] {
  const libraryPaths = new Set(
    libraryAlbums.flatMap((album) => album.files.map((file) => file.relativePath)),
  );
  // A file is still named as the one being copied for a moment after it arrived
  const isCopying =
    copyingFile !== null &&
    !arrivedFiles.some((arrived) => arrived.relativePath === copyingFile.relativePath);
  return [
    ...arrivedFiles.filter((arrived) => arrived.arrivedAtRevision > readAtRevision),
    ...(isCopying ? [copyingFile] : []),
  ]
    .filter((file) => !libraryPaths.has(file.relativePath))
    .map(describeArrivingFile);
}

/** Describes a file on its way as its list shows it: what its tags say is known once it was read there. */
function describeArrivingFile({
  relativePath,
  name,
  albumName,
  sizeBytes,
}: CopyingFile | ArrivedFile): AlbumFile {
  return {
    albumName,
    file: {
      relativePath,
      name,
      albumTag: null,
      titleTag: null,
      pageUrl: null,
      plannedChanges: null,
      sizeBytes,
    },
  };
}
