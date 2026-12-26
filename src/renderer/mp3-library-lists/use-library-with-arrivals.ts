import { useMemo } from "react";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { useRecentDepartures } from "@/hooks/use-recent-departures";
import { useMp3LibraryStatusOf } from "@/mp3-library/mp3-library-status";
import { useKeptEqualParts } from "@/state/use-kept-equal-parts";
import { addFilesToAlbums, type AlbumFile } from "./album-files";
import { listArrivingFiles } from "./arriving-files";
import { findFileCopiedIn } from "./copied-files";
import type { ListedAlbum } from "./listed-file";
import type { Mp3LibraryReading } from "./use-mp3-library-listing";

const NO_ALBUMS: readonly Mp3LibraryAlbum[] = [];

const NO_FILES: readonly AlbumFile[] = [];

/** An MP3 library's list with the files that are copied into it shown ahead of their arrival. */
interface LibraryWithArrivals {
  /** The MP3 library's albums, the arriving files among them at the places they will have. */
  albums: readonly ListedAlbum[];
  /** The files shown ahead of their arrival, by their paths. */
  arrivingPaths: ReadonlySet<string>;
  /** The ones of them whose rows fade out: their file wasn't copied after all. */
  leavingPaths: ReadonlySet<string>;
}

/**
 * Returns an MP3 library's list as it shows while files are copied into it: the file being copied appears
 * at its place already, and stays there once it is copied until the list was read again and has it. A file
 * that isn't copied after all leaves again, fading out first.
 *
 * @param reading What was last read of the MP3 library's folder; null while there is nothing to show of it.
 */
export function useLibraryWithArrivals(
  libraryId: string,
  reading: Mp3LibraryReading | null,
): LibraryWithArrivals {
  const libraryAlbums = reading?.albums ?? NO_ALBUMS;
  const copyingFile = useMp3LibraryStatusOf(libraryId, findFileCopiedIn);
  const arrivedFiles = useMp3LibraryStatusOf(libraryId, (status) => status.arrivedFiles);
  const listedArrivingFiles = useMemo(
    () =>
      reading === null
        ? NO_FILES
        : listArrivingFiles({
            libraryAlbums: reading.albums,
            readAtRevision: reading.readAtRevision,
            copyingFile,
            arrivedFiles,
          }),
    [reading, copyingFile, arrivedFiles],
  );
  // Most often only how far the copying is has changed, which the list itself doesn't depend on
  const arrivingFiles = useKeptEqualParts(listedArrivingFiles);
  const departedFiles = useRecentDepartures(arrivingFiles, getPath);

  return useMemo(() => {
    const libraryPaths = new Set(
      libraryAlbums.flatMap((album) => album.files.map((file) => file.relativePath)),
    );
    // A file that the list has now didn't leave: its row is the list's own from here on
    const leavingFiles = departedFiles.filter((arriving) => !libraryPaths.has(getPath(arriving)));
    const shownFiles = [...arrivingFiles, ...leavingFiles];
    return {
      albums: addFilesToAlbums(libraryAlbums, shownFiles),
      arrivingPaths: new Set(shownFiles.map(getPath)),
      leavingPaths: new Set(leavingFiles.map(getPath)),
    };
  }, [libraryAlbums, arrivingFiles, departedFiles]);
}

function getPath(arriving: AlbumFile): string {
  return arriving.file.relativePath;
}
