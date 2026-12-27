import { useCallback, useEffect, useRef, useState } from "react";
import type { Mp3LibraryListing } from "@shared/mp3-library/mp3-library";
import { useWindowFocus } from "@/hooks/use-window-focus";
import { getMp3LibraryStatus, useMp3LibraryStatusOf } from "@/mp3-library/mp3-library-status";
import { listMp3LibraryContent } from "@/platform/mp3-library";
import { keepEqualParts } from "@/state/keep-equal-parts";

/** What a reading of an MP3 library found, and how new it is. */
export interface Mp3LibraryReading extends Mp3LibraryListing {
  /** The status's `contentRevision` when the reading began: it has whatever was in the library by then. */
  readAtRevision: number;
}

/** What is in an MP3 library, with a way to read it again. */
interface FollowedListing {
  /** What was last read; null until the library was read, and while it isn't connected. */
  reading: Mp3LibraryReading | null;
  /** Reads the library again now; settles once what it read shows (or something newer does). */
  reload: () => Promise<void>;
}

/** How an MP3 library is followed. */
interface ListingOptions {
  /** True while a page that shows it is in sight. */
  isInSight: boolean;
  /**
   * True follows it out of sight too, so its page is up to date when it comes in sight; false keeps what was
   * last read until then, and reads it anew.
   */
  isFollowedOutOfSight: boolean;
}

/**
 * Returns what is in an MP3 library. It is read again whenever it may have changed: with each file that is
 * copied into it, organized in it, or taken from it, after a deletion, when the library is connected, and
 * when the rules of organizing change; and while it is in sight, whenever the window gets the focus, as
 * files may have been deleted in another program meanwhile. What a new reading found as it was stays the
 * same object (see `keepEqualParts`).
 */
export function useMp3LibraryListing(
  libraryId: string,
  { isInSight, isFollowedOutOfSight }: ListingOptions,
): FollowedListing {
  const contentRevision = useMp3LibraryStatusOf(libraryId, (status) => status.contentRevision);
  const isConnected = useMp3LibraryStatusOf(libraryId, (status) => status.presence === "connected");
  const organizedCount = useMp3LibraryStatusOf(
    libraryId,
    (status) => status.organizing?.organizedCount ?? 0,
  );
  const [reading, setReading] = useState<Mp3LibraryReading | null>(null);
  const startedReadingCountRef = useRef(0);
  const shownReadingNumberRef = useRef(0);

  const read = useCallback(
    async (isReadAnew: boolean): Promise<void> => {
      startedReadingCountRef.current += 1;
      const readingNumber = startedReadingCountRef.current;
      const readAtRevision = getMp3LibraryStatus(libraryId).contentRevision;
      const listing = await listMp3LibraryContent(libraryId, isReadAnew);
      // A reading that arrives after a newer one is dropped
      if (readingNumber > shownReadingNumberRef.current) {
        shownReadingNumberRef.current = readingNumber;
        setReading((before) => keepEqualParts(before, { ...listing, readAtRevision }));
      }
    },
    [libraryId],
  );
  const reload = () => read(true);

  if (!isConnected && reading !== null) {
    // React draws again at once, before showing anything
    setReading(null);
  }
  const isFollowed = isInSight || isFollowedOutOfSight;
  useEffect(() => {
    if (isConnected && isFollowed) {
      read(false).catch(logFailedReading);
    }
  }, [read, isConnected, isFollowed, contentRevision, organizedCount]);
  useWindowFocus(() => {
    if (isConnected && isInSight) {
      reload().catch(logFailedReading);
    }
  });

  return { reading, reload };
}

function logFailedReading(error: unknown): void {
  console.error("Could not read what is in an MP3 library.", error);
}
