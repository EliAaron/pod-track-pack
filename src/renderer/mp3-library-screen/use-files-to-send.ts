import { useCallback, useMemo } from "react";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";
import { useDeletionQuestion, type DeletionQuestion } from "@/hooks/use-deletion-question";
import { useFadingDepartures } from "@/hooks/use-fading-departures";
import { usePlainRequest } from "@/hooks/use-plain-request";
import { useDownloadsToCome } from "@/mp3-library/downloads-to-come";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { getRowKey, type ListedAlbum, type ListedFile } from "@/mp3-library-lists/listed-file";
import { leaveOutDownloads, type ListedFiles } from "@/mp3-library-lists/listed-files";
import { useTickedFiles } from "@/mp3-library-lists/use-ticked-files";
import { deleteWaitingFiles } from "@/platform/mp3-library";
import { useKeptEqualParts } from "@/state/use-kept-equal-parts";
import { listToSendAlbums } from "./to-send-list";
import { useSendingOnRows } from "./use-sending-on-rows";

/**
 * The files to send to the MP3 library: the ones that wait and the downloads whose files are still to
 * come, with their ticks and what can be done with them.
 */
export interface FilesToSend extends ListedFiles {
  /**
   * Asks whether to delete files; only the ones that are there already are asked about. The same function
   * between redraws.
   */
  askToDelete: (files: readonly ListedFile[]) => void;
  /** True while files can't be deleted (e.g. another deletion runs). */
  isDeletionBlocked: boolean;
  /**
   * The question whether to delete files: the ones of them that wait leave the list without being sent, to
   * the Recycle Bin where no other library waits for them.
   */
  deletion: DeletionQuestion<ListedFile>;
  /** Why the last deletion left files, in plain words; null when it didn't. */
  failureReason: string | null;
}

/**
 * Returns the files to send, kept up to date. A download's row becomes its file's when the file takes its
 * place; a row that was sent, deleted, or cancelled leaves slowly: a sent one glows first (see
 * `FileListRow`).
 */
export function useFilesToSend(): FilesToSend {
  const libraryId = useMp3LibraryId();
  const albums = useToSendAlbums();
  const { shownList: shownAlbums, leavingKeys } = useFadingDepartures(albums, listRowKeys, {
    fadeMilliseconds: MOTION_MILLISECONDS.slow,
  });
  const ticks = useTickedFiles(albums);
  const rowKeysByPath = useMemo(() => mapRowKeysByPath(shownAlbums), [shownAlbums]);
  const copying = useSendingOnRows(rowKeysByPath);
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);
  const deletionRequest = usePlainRequest("The files couldn't be deleted.");
  const deletion = useDeletionQuestion((files: readonly ListedFile[]) => {
    deletionRequest.forgetFailure();
    deletionRequest.follow(
      deleteWaitingFiles(
        libraryId,
        files.map((file) => file.relativePath),
      ),
    );
  });
  const askDeletionQuestion = deletion.ask;
  const askToDelete = useCallback(
    (files: readonly ListedFile[]) => askDeletionQuestion(leaveOutDownloads(files)),
    [askDeletionQuestion],
  );

  return {
    albums: shownAlbums,
    leavingKeys,
    ticks,
    copying,
    askToDelete,
    isDeletionBlocked: deletionRequest.isRunning || isSending,
    deletion,
    failureReason: deletionRequest.failureReason,
  };
}

/** Returns the To send list's albums as they are now (see `listToSendAlbums`). */
function useToSendAlbums(): readonly ListedAlbum[] {
  const waitingAlbums = useMp3LibraryStatus((status) => status.waitingFiles.albums);
  const downloadedFiles = useMp3LibraryStatus((status) => status.downloadedFiles);
  const downloadsToCome = useDownloadsToCome();
  const albums = useMemo(
    () => listToSendAlbums({ waitingAlbums, downloadsToCome, downloadedFiles }),
    [waitingAlbums, downloadsToCome, downloadedFiles],
  );
  return useKeptEqualParts(albums);
}

function listRowKeys(albums: readonly ListedAlbum[]): string[] {
  return albums.flatMap((album) => album.files.map(getRowKey));
}

/** Returns the keys of the rows whose key isn't their file's path, by that path. */
function mapRowKeysByPath(albums: readonly ListedAlbum[]): ReadonlyMap<string, string> {
  const files = albums.flatMap((album) => leaveOutDownloads(album.files));
  return new Map(
    files.flatMap((file) => (file.rowKey === undefined ? [] : [[file.relativePath, file.rowKey]])),
  );
}
