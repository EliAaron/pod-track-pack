import { useMemo } from "react";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { useRecentDepartures } from "@/hooks/use-recent-departures";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { addFilesToAlbums } from "./album-files";
import { listArrivingFiles, type ArrivingFile } from "./arriving-files";
import type { Mp3LibraryAlbumsReading } from "./use-mp3-library-albums";

const NO_FILES: readonly ArrivingFile[] = [];

/** The MP3 library's list with the files a sending brings shown ahead of their arrival. */
interface LibraryWithArrivals {
  /** The MP3 library's albums, the arriving files among them at the places they will have. */
  albums: readonly Mp3LibraryAlbum[];
  /** The files shown ahead of their arrival, by their paths. */
  arrivingPaths: ReadonlySet<string>;
  /** The ones of them whose rows fade out: their file wasn't sent after all. */
  leavingPaths: ReadonlySet<string>;
}

/**
 * Returns the MP3 library's list as the screen shows it during a sending: the file being copied appears
 * at its place already, and stays there once it is copied until the list was read again and has it. A file
 * that isn't sent after all leaves again, fading out first.
 *
 * @param reading What was last read of the MP3 library's folder.
 */
export function useLibraryWithArrivals({
  albums: libraryAlbums,
  readAtRevision,
}: Pick<Mp3LibraryAlbumsReading, "albums" | "readAtRevision">): LibraryWithArrivals {
  const waitingAlbums = useMp3LibraryStatus((status) => status.waitingFiles.albums);
  const copyingFile = useMp3LibraryStatus((status) => status.sending?.currentFile ?? null);
  const sentFiles = useMp3LibraryStatus((status) => status.sentFiles);
  const arrivingFiles = useMemo(
    () =>
      libraryAlbums === null
        ? NO_FILES
        : listArrivingFiles({
            libraryAlbums,
            readAtRevision,
            waitingAlbums,
            copyingFile,
            sentFiles,
          }),
    [libraryAlbums, readAtRevision, waitingAlbums, copyingFile, sentFiles],
  );
  const departedFiles = useRecentDepartures(arrivingFiles, getPath);

  return useMemo(() => {
    const libraryPaths = new Set(
      (libraryAlbums ?? []).flatMap((album) => album.files.map(getFilePath)),
    );
    // A file that the list has now didn't leave: its row is the list's own from here on
    const leavingFiles = departedFiles.filter((arriving) => !libraryPaths.has(getPath(arriving)));
    const shownFiles = [...arrivingFiles, ...leavingFiles];
    return {
      albums: addFilesToAlbums(libraryAlbums ?? [], shownFiles),
      arrivingPaths: new Set(shownFiles.map(getPath)),
      leavingPaths: new Set(leavingFiles.map(getPath)),
    };
  }, [libraryAlbums, arrivingFiles, departedFiles]);
}

function getPath(arriving: ArrivingFile): string {
  return arriving.file.relativePath;
}

function getFilePath(file: { relativePath: string }): string {
  return file.relativePath;
}
