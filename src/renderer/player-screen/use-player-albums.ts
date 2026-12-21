import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerAlbum } from "@shared/player/player";
import { listPlayerAlbums } from "@/platform/player";
import { usePlayerStatus } from "@/player/player-status";

/** What is in the player's folder, with a way to read it again. */
interface PlayerAlbumsReading {
  /** The player's files by album; null until they were read for the first time. */
  albums: PlayerAlbum[] | null;
  /** Reads the player's folder again now; settles once what it read shows (or something newer does). */
  reloadAlbums: () => Promise<void>;
}

/**
 * Returns what is in the player's folder, by album. It is read again whenever it may have changed: after
 * a sending, with each file a sending or an organizing in progress is done with, after a deletion, when
 * the player is plugged in, and when the rules of organizing change.
 */
export function usePlayerAlbums(): PlayerAlbumsReading {
  const contentRevision = usePlayerStatus((status) => status.contentRevision);
  const sentCount = usePlayerStatus((status) => status.sending?.sentCount ?? 0);
  const organizedCount = usePlayerStatus((status) => status.organizing?.organizedCount ?? 0);
  const [albums, setAlbums] = useState<PlayerAlbum[] | null>(null);
  const startedReadingCountRef = useRef(0);
  const shownReadingNumberRef = useRef(0);

  const reloadAlbums = useCallback(async (): Promise<void> => {
    startedReadingCountRef.current += 1;
    const readingNumber = startedReadingCountRef.current;
    const readAlbums = await listPlayerAlbums();
    // A reading that arrives after a newer one is dropped
    if (readingNumber > shownReadingNumberRef.current) {
      shownReadingNumberRef.current = readingNumber;
      setAlbums(readAlbums);
    }
  }, []);

  useEffect(() => {
    reloadAlbums().catch((error: unknown) =>
      console.error("Could not read what is on the player.", error),
    );
  }, [reloadAlbums, contentRevision, sentCount, organizedCount]);

  return { albums, reloadAlbums };
}
