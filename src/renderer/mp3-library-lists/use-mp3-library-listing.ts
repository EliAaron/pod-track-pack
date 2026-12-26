import { useCallback, useEffect, useRef, useState } from "react";
import type { Mp3LibraryListing } from "@shared/mp3-library/mp3-library";
import { getMp3LibraryStatus, useMp3LibraryStatusOf } from "@/mp3-library/mp3-library-status";
import { listMp3LibraryContent } from "@/platform/mp3-library";
import { keepEqualParts } from "@/state/keep-equal-parts";

/** What a reading of an MP3 library's folder found, and how new it is. */
export interface Mp3LibraryReading extends Mp3LibraryListing {
  /** The status's `contentRevision` when the reading began: it has whatever was in the folder by then. */
  readAtRevision: number;
}

/** What is in an MP3 library's folder, with a way to read it again. */
interface FollowedListing {
  /** What was last read; null until the folder was read, and while the library isn't connected. */
  reading: Mp3LibraryReading | null;
  /** Reads the folder again now; settles once what it read shows (or something newer does). */
  reload: () => Promise<void>;
}

/** How an MP3 library's folder is followed. */
interface ListingOptions {
  /**
   * False keeps what was last read as it is (e.g. while nothing shows it); once true again, the folder is
   * read anew. True when not given.
   */
  isFollowed?: boolean;
}

/**
 * Returns what is in an MP3 library's folder. It is read again whenever it may have changed: with each file
 * that is copied into it, organized in it, or taken from it, after a deletion, when the library is
 * connected, and when the rules of organizing change. What a new reading found as it was stays the same
 * object (see `keepEqualParts`).
 */
export function useMp3LibraryListing(
  libraryId: string,
  { isFollowed = true }: ListingOptions = {},
): FollowedListing {
  const contentRevision = useMp3LibraryStatusOf(libraryId, (status) => status.contentRevision);
  const isConnected = useMp3LibraryStatusOf(libraryId, (status) => status.folderPath !== null);
  const organizedCount = useMp3LibraryStatusOf(
    libraryId,
    (status) => status.organizing?.organizedCount ?? 0,
  );
  const [reading, setReading] = useState<Mp3LibraryReading | null>(null);
  const startedReadingCountRef = useRef(0);
  const shownReadingNumberRef = useRef(0);

  const reload = useCallback(async (): Promise<void> => {
    startedReadingCountRef.current += 1;
    const readingNumber = startedReadingCountRef.current;
    const readAtRevision = getMp3LibraryStatus(libraryId).contentRevision;
    const listing = await listMp3LibraryContent(libraryId);
    // A reading that arrives after a newer one is dropped
    if (readingNumber > shownReadingNumberRef.current) {
      shownReadingNumberRef.current = readingNumber;
      setReading((before) => keepEqualParts(before, { ...listing, readAtRevision }));
    }
  }, [libraryId]);

  if (!isConnected && reading !== null) {
    // React draws again at once, before showing anything
    setReading(null);
  }
  useEffect(() => {
    if (!isConnected || !isFollowed) {
      return;
    }
    reload().catch((error: unknown) =>
      console.error("Could not read what is in an MP3 library.", error),
    );
  }, [reload, isConnected, isFollowed, contentRevision, organizedCount]);

  return { reading, reload };
}
