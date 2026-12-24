import type {
  CopyingFile,
  Mp3LibraryAlbum,
  Mp3LibraryFile,
  SentFile,
} from "@shared/mp3-library/mp3-library";

/**
 * A file shown in the MP3 library's list ahead of its arrival there: it is being copied, or it was copied
 * and the list wasn't read again since.
 */
export interface ArrivingFile {
  /** The album it counts in. */
  albumName: string;
  file: Mp3LibraryFile;
}

/** What tells which files are arriving. */
interface SendingFacts {
  /** The MP3 library's list as last read. */
  libraryAlbums: readonly Mp3LibraryAlbum[];
  /** The status's `contentRevision` that the list is at least as new as. */
  readAtRevision: number;
  /** The files that wait to be sent: the file being copied is described as it is there. */
  waitingAlbums: readonly Mp3LibraryAlbum[];
  /** The file being copied now; null while none is. */
  copyingFile: CopyingFile | null;
  /** The files the sending has copied. */
  sentFiles: readonly SentFile[];
}

/**
 * Returns the files to show in the MP3 library's list ahead of their arrival: the files that were sent
 * since the list was read, then the one being copied. A file the list has already (one being replaced
 * too) isn't one of them, nor is a sent file that a later reading doesn't have (it was deleted since).
 */
export function listArrivingFiles({
  libraryAlbums,
  readAtRevision,
  waitingAlbums,
  copyingFile,
  sentFiles,
}: SendingFacts): ArrivingFile[] {
  const libraryPaths = new Set(
    libraryAlbums.flatMap((album) => album.files.map((file) => file.relativePath)),
  );
  const arrivingFiles = sentFiles
    .filter((sent) => sent.sentAtRevision > readAtRevision && !libraryPaths.has(sent.relativePath))
    .map(describeSentFile);
  const isCopyShownAhead =
    copyingFile !== null &&
    !libraryPaths.has(copyingFile.relativePath) &&
    !sentFiles.some((sent) => sent.relativePath === copyingFile.relativePath);
  const copyingArrival = isCopyShownAhead
    ? findWaitingFile(waitingAlbums, copyingFile.relativePath)
    : null;
  return copyingArrival ? [...arrivingFiles, copyingArrival] : arrivingFiles;
}

function describeSentFile(sent: SentFile): ArrivingFile {
  return {
    albumName: sent.albumName,
    file: {
      relativePath: sent.relativePath,
      name: sent.name,
      albumTag: null,
      titleTag: null,
      pageUrl: null,
      plannedChanges: null,
      sizeBytes: sent.sizeBytes,
    },
  };
}

/** Finds a file among the waiting files, with the album it shows in; null when it isn't there. */
function findWaitingFile(
  waitingAlbums: readonly Mp3LibraryAlbum[],
  relativePath: string,
): ArrivingFile | null {
  for (const album of waitingAlbums) {
    const file = album.files.find((albumFile) => albumFile.relativePath === relativePath);
    if (file) {
      return { albumName: album.name, file };
    }
  }
  return null;
}
