import { useDownloadsToCome } from "./downloads-to-come";
import { useMp3LibraryStatus } from "./mp3-library-status";
import {
  measureFilesToSend,
  planRoomAfterSending,
  type SizedFileToSend,
} from "./room-after-sending";

/** The MP3 library's room: as it is, or as it was when the MP3 library was last connected. */
export interface LibraryRoom {
  freeBytes: number;
  totalBytes: number;
  /** When it was read, while the MP3 library isn't connected; null for the room as it is now. */
  readAtMilliseconds: number | null;
}

/** Returns the MP3 library's room, kept up to date; null while none is known. */
export function useLibraryRoom(): LibraryRoom | null {
  const freeBytes = useMp3LibraryStatus((status) => status.freeBytes);
  const totalBytes = useMp3LibraryStatus((status) => status.totalBytes);
  const rememberedSpace = useMp3LibraryStatus((status) => status.rememberedSpace);
  if (freeBytes !== null && totalBytes !== null) {
    return { freeBytes, totalBytes, readAtMilliseconds: null };
  }
  return rememberedSpace;
}

/**
 * Returns how much room is missing in the MP3 library for all the files to send, downloads still coming
 * among them, by its last known room while it isn't connected; 0 when they fit, and when no room is known.
 */
export function useMissingRoomBytes(): number {
  const room = useLibraryRoom();
  const waitingAlbums = useMp3LibraryStatus((status) => status.waitingFiles.albums);
  const copyingFile = useMp3LibraryStatus((status) => status.sending?.currentFile ?? null);
  const downloads = useDownloadsToCome();
  if (room === null) {
    return 0;
  }
  const filesToSend: SizedFileToSend[] = [
    ...waitingAlbums.flatMap((album) => album.files),
    ...downloads.map((download) => ({ relativePath: "", sizeBytes: 0, download })),
  ];
  const { sizeBytes } = measureFilesToSend(filesToSend, copyingFile);
  return planRoomAfterSending(room.freeBytes, sizeBytes).missingBytes;
}
