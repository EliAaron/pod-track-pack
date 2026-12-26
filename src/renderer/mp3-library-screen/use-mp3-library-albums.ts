import { useCallback, useEffect, useRef, useState } from "react";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { getMp3LibraryStatus, useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { listMp3LibraryAlbums } from "@/platform/mp3-library";

/** What a reading of the MP3 library's folder found. */
interface ReadAlbums {
  albums: Mp3LibraryAlbum[];
  /** The status's `contentRevision` when the reading began: it has whatever was in the folder by then. */
  readAtRevision: number;
}

/** What is in the MP3 library's folder, with a way to read it again. */
export interface Mp3LibraryAlbumsReading {
  /** The MP3 library's files by album; null until they were read, and while it isn't connected. */
  albums: Mp3LibraryAlbum[] | null;
  /** The status's `contentRevision` that the albums are at least as new as; 0 while they are null. */
  readAtRevision: number;
  /** Reads the MP3 library's folder again now; settles once what it read shows (or something newer does). */
  reloadAlbums: () => Promise<void>;
}

/**
 * Returns what is in the MP3 library's folder, by album. It is read again whenever it may have changed:
 * with each file a sending or an organizing in progress is done with, after a deletion, when the MP3
 * library is connected, and when the rules of organizing change.
 */
export function useMp3LibraryAlbums(): Mp3LibraryAlbumsReading {
  const libraryId = useMp3LibraryId();
  const contentRevision = useMp3LibraryStatus((status) => status.contentRevision);
  const isConnected = useMp3LibraryStatus((status) => status.folderPath !== null);
  const organizedCount = useMp3LibraryStatus((status) => status.organizing?.organizedCount ?? 0);
  const [readAlbums, setReadAlbums] = useState<ReadAlbums | null>(null);
  const startedReadingCountRef = useRef(0);
  const shownReadingNumberRef = useRef(0);

  const reloadAlbums = useCallback(async (): Promise<void> => {
    startedReadingCountRef.current += 1;
    const readingNumber = startedReadingCountRef.current;
    const readAtRevision = getMp3LibraryStatus(libraryId).contentRevision;
    const albums = await listMp3LibraryAlbums(libraryId);
    // A reading that arrives after a newer one is dropped
    if (readingNumber > shownReadingNumberRef.current) {
      shownReadingNumberRef.current = readingNumber;
      setReadAlbums({ albums, readAtRevision });
    }
  }, [libraryId]);

  if (!isConnected && readAlbums !== null) {
    // React draws again at once, before showing anything
    setReadAlbums(null);
  }
  useEffect(() => {
    if (!isConnected) {
      return;
    }
    reloadAlbums().catch((error: unknown) =>
      console.error("Could not read what is in the MP3 library.", error),
    );
  }, [reloadAlbums, isConnected, contentRevision, organizedCount]);

  return {
    albums: readAlbums?.albums ?? null,
    readAtRevision: readAlbums?.readAtRevision ?? 0,
    reloadAlbums,
  };
}
