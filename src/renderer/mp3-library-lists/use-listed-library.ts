import { useMemo } from "react";
import type { GoneFile } from "@shared/mp3-library/gone-files";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";
import { useFadingDepartures } from "@/hooks/use-fading-departures";
import type { ListedFiles } from "./listed-files";
import { useCopyingOnLibraryRows } from "./use-copying-on-library-rows";
import { useLibraryWithArrivals } from "./use-library-with-arrivals";
import type { Mp3LibraryReading } from "./use-mp3-library-listing";
import { useTickedFiles } from "./use-ticked-files";

const NO_PATHS: ReadonlySet<string> = new Set();

const NO_GONE_FILES: readonly GoneFile[] = [];

/** What is in an MP3 library, as its list shows it. */
export interface ListedLibrary extends ListedFiles {
  /** The files that were in the library, or were to come, and aren't there. */
  goneFiles: readonly GoneFile[];
}

/**
 * Returns what is in an MP3 library as its list shows it: with the files that are copied into it ahead of
 * their arrival (see `useLibraryWithArrivals`), and with the ones that are gone from it until their rows
 * have faded out.
 *
 * @param reading What was last read of the library's folder; null while there is nothing to show of it.
 * @param deletedPaths The files that were deleted in the list itself: their rows faded out before that.
 */
export function useListedLibrary(
  libraryId: string,
  reading: Mp3LibraryReading | null,
  deletedPaths: ReadonlySet<string> = NO_PATHS,
): ListedLibrary {
  const { shownList: shownReading, leavingKeys: gonePaths } = useFadingDepartures(
    reading,
    listPaths,
    { fadeMilliseconds: MOTION_MILLISECONDS.slow, fadedKeys: deletedPaths },
  );
  const { albums, arrivingPaths, leavingPaths } = useLibraryWithArrivals(libraryId, shownReading);
  const ticks = useTickedFiles(reading?.albums ?? null);
  const copying = useCopyingOnLibraryRows(libraryId, { arrivingPaths, deletedPaths });
  const leavingKeys = useMemo(
    () => new Set([...gonePaths, ...leavingPaths]),
    [gonePaths, leavingPaths],
  );

  return {
    albums,
    leavingKeys,
    ticks,
    copying,
    goneFiles: shownReading?.goneFiles ?? NO_GONE_FILES,
  };
}

function listPaths(reading: Mp3LibraryReading | null): string[] {
  return (reading?.albums ?? []).flatMap((album) => album.files.map((file) => file.relativePath));
}
