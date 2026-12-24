import { useMemo } from "react";
import { useTickedKeys } from "@/state/ticked-keys";
import { getRowKey, type ListedAlbum, type ListedFile } from "./listed-file";

/** The ticked files of one of the MP3 library screen's lists, with ways to change the ticks. */
export interface TickedMp3LibraryFiles {
  /** The ticked files, by `getRowKey`. */
  tickedKeys: ReadonlySet<string>;
  /** The ticked files, in the list's order. */
  tickedFiles: ListedFile[];
  /** Ticks or unticks the files with the given row keys (one file, or all of an album). */
  setFilesTicked: (rowKeys: readonly string[], isTicked: boolean) => void;
  /** Unticks every file. */
  clearTicks: () => void;
}

/**
 * Keeps which files of a list are ticked. A file that is no longer in the list is no longer ticked.
 *
 * @param albums The list's files; null while they aren't read yet.
 */
export function useTickedMp3LibraryFiles(
  albums: readonly ListedAlbum[] | null,
): TickedMp3LibraryFiles {
  const files = useMemo(() => (albums ?? []).flatMap((album) => album.files), [albums]);
  const rowKeys = useMemo(() => files.map(getRowKey), [files]);
  const { tickedKeys, setTicked, clearTicked } = useTickedKeys(rowKeys);
  const tickedFiles = useMemo(
    () => files.filter((file) => tickedKeys.has(getRowKey(file))),
    [files, tickedKeys],
  );

  return {
    tickedKeys,
    tickedFiles,
    setFilesTicked: setTicked,
    clearTicks: clearTicked,
  };
}
