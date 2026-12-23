import { useMemo } from "react";
import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { useTickedKeys } from "@/state/ticked-keys";

/** The ticked files of the MP3 library's list, with ways to change the ticks. */
export interface TickedMp3LibraryFiles {
  /** The ticked files' paths below the MP3 library's folder. */
  tickedPaths: ReadonlySet<string>;
  /** The ticked files, in the list's order. */
  tickedFiles: Mp3LibraryFile[];
  /** Ticks or unticks the files with the given paths (one file, or all of an album). */
  setFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
  /** Unticks every file. */
  clearTicks: () => void;
}

/**
 * Keeps which files of the MP3 library's list are ticked. A file that is no longer in the MP3 library is
 * no longer ticked.
 *
 * @param albums What is in the MP3 library; null while it isn't read yet.
 */
export function useTickedMp3LibraryFiles(
  albums: readonly Mp3LibraryAlbum[] | null,
): TickedMp3LibraryFiles {
  const files = useMemo(() => (albums ?? []).flatMap((album) => album.files), [albums]);
  const filePaths = useMemo(() => files.map((file) => file.relativePath), [files]);
  const { tickedKeys, setTicked, clearTicked } = useTickedKeys(filePaths);
  const tickedFiles = useMemo(
    () => files.filter((file) => tickedKeys.has(file.relativePath)),
    [files, tickedKeys],
  );

  return {
    tickedPaths: tickedKeys,
    tickedFiles,
    setFilesTicked: setTicked,
    clearTicks: clearTicked,
  };
}
