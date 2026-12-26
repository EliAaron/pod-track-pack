import { useMemo } from "react";
import { useTickedKeys } from "@/state/ticked-keys";
import { getRowKey, type ListedAlbum, type ListedFile } from "./listed-file";

/** The ticked files of a list, with ways to change the ticks; the same object until one of them changes. */
export interface TickedFiles {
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
 * Keeps which files of a list are ticked. A file that is no longer in the list (e.g. it was moved to another
 * library) is no longer ticked, also when it comes back.
 *
 * @param albums The list's files; null while they aren't read yet.
 */
export function useTickedFiles(albums: readonly ListedAlbum[] | null): TickedFiles {
  const files = useMemo(() => (albums ?? []).flatMap((album) => album.files), [albums]);
  const rowKeys = useMemo(() => files.map(getRowKey), [files]);
  const { tickedKeys, setTicked, clearTicked } = useTickedKeys(rowKeys, {
    areGoneKeysForgotten: albums !== null,
  });
  const tickedFiles = useMemo(
    () => files.filter((file) => tickedKeys.has(getRowKey(file))),
    [files, tickedKeys],
  );

  return useMemo(
    () => ({ tickedKeys, tickedFiles, setFilesTicked: setTicked, clearTicks: clearTicked }),
    [tickedKeys, tickedFiles, setTicked, clearTicked],
  );
}
