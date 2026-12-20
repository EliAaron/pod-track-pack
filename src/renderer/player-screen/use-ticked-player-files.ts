import { useMemo } from "react";
import type { PlayerAlbum, PlayerFile } from "@shared/player/player";
import { useTickedKeys } from "@/state/ticked-keys";

/** The ticked files of the player's list, with ways to change the ticks. */
interface TickedPlayerFiles {
  /** The ticked files' paths below the player's folder. */
  tickedPaths: ReadonlySet<string>;
  /** The ticked files, in the list's order. */
  tickedFiles: PlayerFile[];
  /** Ticks or unticks the files with the given paths (one file, or all of an album). */
  setFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
  /** Unticks every file. */
  clearTicks: () => void;
}

/**
 * Keeps which files of the player's list are ticked. A file that is no longer on the player is no longer
 * ticked.
 *
 * @param albums What is on the player; null while it isn't read yet.
 */
export function useTickedPlayerFiles(albums: readonly PlayerAlbum[] | null): TickedPlayerFiles {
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
