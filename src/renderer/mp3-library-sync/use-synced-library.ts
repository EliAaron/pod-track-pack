import { useMemo } from "react";
import type { SyncedLibrary } from "@shared/mp3-library-sync/sync-plan";
import { isolateDirection } from "@shared/text/text-direction";
import { useWindowFocus } from "@/hooks/use-window-focus";
import { useMp3LibraryStatusOf } from "@/mp3-library/mp3-library-status";
import { useIsMp3LibrarySyncInSight } from "@/mp3-library/shown-mp3-library";
import { getRowKey, type ListedAlbum, type ListedFile } from "@/mp3-library-lists/listed-file";
import type { CopyingOnRows } from "@/mp3-library-lists/listed-files";
import { useListedLibrary, type ListedLibrary } from "@/mp3-library-lists/use-listed-library";
import { useMp3LibraryListing } from "@/mp3-library-lists/use-mp3-library-listing";

/** One of the two MP3 libraries on the Sync page, by itself. */
export interface ShownLibrary {
  libraryId: string;
  /** Its name, kept apart from the words around it (it may be Hebrew). */
  name: string;
  isConnected: boolean;
  /** True once its folder was read, while it is connected. */
  isRead: boolean;
  /** False when a part of its folder couldn't be read. */
  isWhole: boolean;
  /** Its free space; null while that isn't known. */
  freeBytes: number | null;
  /** What is in it, as its list shows it. */
  files: ListedLibrary;
  /** What is in it, as a Sync takes it. */
  synced: SyncedLibrary;
}

/**
 * Returns an MP3 library as the Sync page shows it, kept up to date while the page is in sight. It is read
 * again whenever the window gets the focus: files may have been deleted in another program meanwhile.
 */
export function useSyncedLibrary(libraryId: string): ShownLibrary {
  const isInSight = useIsMp3LibrarySyncInSight();
  const name = useMp3LibraryStatusOf(libraryId, (status) => status.name);
  const isConnected = useMp3LibraryStatusOf(libraryId, (status) => status.folderPath !== null);
  const freeBytes = useMp3LibraryStatusOf(libraryId, (status) => status.freeBytes);
  const waitingAlbums = useMp3LibraryStatusOf(libraryId, (status) => status.waitingFiles.albums);
  const { reading, reload } = useMp3LibraryListing(libraryId, { isFollowed: isInSight });
  const files = useListedLibrary(libraryId, reading);
  const syncedAlbums = useAlbumsWithoutUnarrived(files);
  const { goneFiles } = files;
  const synced = useMemo(
    () => ({ albums: syncedAlbums, goneFiles, waitingAlbums }),
    [syncedAlbums, goneFiles, waitingAlbums],
  );

  useWindowFocus(() => {
    if (isInSight && isConnected) {
      reload().catch((error: unknown) =>
        console.error("Could not read what is in an MP3 library.", error),
      );
    }
  });

  return {
    libraryId,
    name: isolateDirection(name),
    isConnected,
    isRead: reading !== null,
    isWhole: reading?.isWhole ?? false,
    freeBytes,
    files,
    synced,
  };
}

/** Returns the albums of a list as a Sync takes them: a file that is copied there counts once it has arrived. */
function useAlbumsWithoutUnarrived({
  albums,
  copying: { arrivingKeys, arrivedKeys },
}: ListedLibrary): readonly ListedAlbum[] {
  return useMemo(
    () => leaveOutUnarrived(albums, { arrivingKeys, arrivedKeys }),
    [albums, arrivingKeys, arrivedKeys],
  );
}

function leaveOutUnarrived(
  albums: readonly ListedAlbum[],
  { arrivingKeys, arrivedKeys }: Pick<CopyingOnRows, "arrivingKeys" | "arrivedKeys">,
): readonly ListedAlbum[] {
  const isThere = (file: ListedFile) =>
    !arrivingKeys.has(getRowKey(file)) || arrivedKeys.has(getRowKey(file));
  return arrivingKeys.size === 0
    ? albums
    : albums.map(({ name, files }) => ({ name, files: files.filter(isThere) }));
}
