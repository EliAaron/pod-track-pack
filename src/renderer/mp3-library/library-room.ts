import { useMemo } from "react";
import { leaveMarkedFiles, isDownloadSentWhenReady } from "@shared/mp3-library/send-when-ready";
import { useDownloadsToCome } from "./downloads-to-come";
import { useMp3LibraryStatus } from "./mp3-library-status";
import {
  measureFilesToSend,
  planRoomAfterSending,
  type SizedFileToSend,
  type SizeToSend,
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

/** How much the files to send take: all of them, and the ones that are sent automatically. */
interface SizesToSend {
  all: SizeToSend;
  sentAutomatically: SizeToSend;
}

/** Returns how much the files to send take, downloads still coming among them, kept up to date. */
export function useSizesToSend(): SizesToSend {
  const waitingAlbums = useMp3LibraryStatus((status) => status.waitingFiles.albums);
  const marks = useMp3LibraryStatus((status) => status.sendWhenReady);
  const copyingFile = useMp3LibraryStatus((status) => status.sending?.currentFile ?? null);
  const downloads = useDownloadsToCome();
  return useMemo(() => {
    const waitingFiles = waitingAlbums.flatMap((album) => album.files);
    const markedDownloads = downloads.filter((download) =>
      isDownloadSentWhenReady(marks, download.id),
    );
    return {
      all: measureFilesToSend([...waitingFiles, ...downloads.map(toFileToCome)], copyingFile),
      sentAutomatically: measureFilesToSend(
        [...leaveMarkedFiles(waitingFiles, marks), ...markedDownloads.map(toFileToCome)],
        copyingFile,
      ),
    };
  }, [waitingAlbums, marks, copyingFile, downloads]);
}

function toFileToCome(download: SizedFileToSend["download"]): SizedFileToSend {
  return { relativePath: "", sizeBytes: 0, download };
}

/**
 * Returns how much room is missing in the MP3 library for all the files to send, by its last known room
 * while it isn't connected; 0 when they fit, when no room is known, and during a sending.
 */
export function useMissingRoomBytes(): number {
  const room = useLibraryRoom();
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);
  const { all } = useSizesToSend();
  return room === null || isSending ? 0 : planRoomAfterSending(room, all.sizeBytes).missingBytes;
}
