import { useMemo } from "react";
import { useDeletionQuestion, type DeletionQuestion } from "@/hooks/use-deletion-question";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import type { ListedFile } from "./listed-file";
import type { ListedFiles } from "./listed-files";
import { useFileDeletion } from "./use-file-deletion";
import { useFileOrganizing } from "./use-file-organizing";
import { useLibraryWithArrivals } from "./use-library-with-arrivals";
import { useMp3LibraryAlbums } from "./use-mp3-library-albums";
import { useSendingOnRows } from "./use-sending-on-rows";
import { useTickedMp3LibraryFiles } from "./use-ticked-mp3-library-files";

/** What is in the MP3 library, with its ticks and what can be done with it. */
export interface FilesInLibrary extends ListedFiles {
  /** True once the MP3 library's folder was read, while it is connected. */
  isRead: boolean;
  /** The question whether to delete files from the MP3 library, for good. */
  deletion: DeletionQuestion<ListedFile>;
  /** Makes the files' planned changes. */
  organizeFiles: () => void;
  isOrganizing: boolean;
  /** True while files can't be organized: files are sent to the MP3 library. */
  isOrganizingBlocked: boolean;
  /** Why the last deletion or organizing left files as they were, in plain words; null when it didn't. */
  failureReason: string | null;
}

/**
 * Returns what is in the MP3 library, kept up to date while it is connected. During a sending, the file
 * being copied shows at its place already (see `useLibraryWithArrivals`).
 */
export function useFilesInLibrary(): FilesInLibrary {
  const reading = useMp3LibraryAlbums();
  const { albums: readAlbums, reloadAlbums } = reading;
  const library = useLibraryWithArrivals(reading);
  const ticks = useTickedMp3LibraryFiles(readAlbums);
  const deletion = useFileDeletion(reloadAlbums);
  const organizing = useFileOrganizing(reloadAlbums);
  const sending = useSendingOnRows({ arrivingKeys: library.arrivingPaths });
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);
  // In the MP3 library's list a file's row is told apart by the file's path
  const leavingKeys = useMemo(
    () => new Set([...deletion.leavingPaths, ...library.leavingPaths]),
    [deletion.leavingPaths, library.leavingPaths],
  );

  const deletionQuestion = useDeletionQuestion(
    (files: readonly ListedFile[]) =>
      void deletion.deleteFiles(files.map((file) => file.relativePath)),
  );

  return {
    isRead: readAlbums !== null,
    albums: library.albums,
    leavingKeys,
    ticks,
    sending,
    askToDelete: deletionQuestion.ask,
    // A deletion or an organizing runs
    isDeletionBlocked: deletion.isDeleting || organizing.isOrganizing,
    deletion: deletionQuestion,
    organizeFiles: () => void organizing.organizeFiles(),
    isOrganizing: organizing.isOrganizing,
    isOrganizingBlocked: isSending,
    failureReason: deletion.failureReason ?? organizing.failureReason,
  };
}
