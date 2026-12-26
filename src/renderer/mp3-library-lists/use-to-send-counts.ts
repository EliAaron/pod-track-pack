import { useMemo } from "react";
import { toAlbumKey } from "@shared/mp3-library/album-key";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";

/** Returns how many of the files that wait for the MP3 library will join each album, by `toAlbumKey`. */
export function useToSendCounts(): ReadonlyMap<string, number> {
  const waitingAlbums = useMp3LibraryStatus((status) => status.waitingFiles.albums);
  return useMemo(
    () => new Map(waitingAlbums.map((album) => [toAlbumKey(album.name), album.files.length])),
    [waitingAlbums],
  );
}
