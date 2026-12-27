import { useMemo } from "react";
import { useDeletionQuestion, type DeletionQuestion } from "@/hooks/use-deletion-question";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { useIsMp3LibraryPageInSight } from "@/mp3-library/shown-mp3-library";
import type { ListedFile } from "@/mp3-library-lists/listed-file";
import type { ListedFiles } from "@/mp3-library-lists/listed-files";
import { useListedLibrary } from "@/mp3-library-lists/use-listed-library";
import { useMp3LibraryListing } from "@/mp3-library-lists/use-mp3-library-listing";
import { useFileDeletion } from "./use-file-deletion";
import { useFileOrganizing } from "./use-file-organizing";

/** What is in the MP3 library, with its ticks and what can be done with it. */
export interface FilesInLibrary extends ListedFiles {
  /** True once the MP3 library was read, while it is connected. */
  isRead: boolean;
  /** False when a part of it couldn't be read. */
  isWhole: boolean;
  /** Reads it again. */
  readAgain: () => void;
  /** Asks whether to delete files; the same function between redraws. */
  askToDelete: (files: readonly ListedFile[]) => void;
  /** True while files can't be deleted (e.g. another deletion runs). */
  isDeletionBlocked: boolean;
  /** The question whether to delete files from the MP3 library. */
  deletion: DeletionQuestion<ListedFile>;
  /** Makes the files' planned changes. */
  organizeFiles: () => void;
  isOrganizing: boolean;
  /** True while files can't be organized: files are copied to the MP3 library, or from it. */
  isOrganizingBlocked: boolean;
  /** Why the last deletion or organizing left files as they were, in plain words; null when it didn't. */
  failureReason: string | null;
}

/** Returns what is in the MP3 library, kept up to date while it is connected (see `useListedLibrary`). */
export function useFilesInLibrary(): FilesInLibrary {
  const libraryId = useMp3LibraryId();
  const { reading, reload } = useMp3LibraryListing(libraryId, {
    isInSight: useIsMp3LibraryPageInSight(libraryId),
    isFollowedOutOfSight: true,
  });
  const deletion = useFileDeletion(reload);
  const organizing = useFileOrganizing(reload);
  const { albums, leavingKeys, ticks, copying } = useListedLibrary(
    libraryId,
    reading,
    deletion.deletedPaths,
  );
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);
  const isTransferring = useMp3LibraryStatus((status) => status.transfer !== null);
  // In the MP3 library's list a file's row is told apart by the file's path
  const allLeavingKeys = useMemo(
    () => new Set([...deletion.leavingPaths, ...leavingKeys]),
    [deletion.leavingPaths, leavingKeys],
  );

  const deletionQuestion = useDeletionQuestion(
    (files: readonly ListedFile[]) =>
      void deletion.deleteFiles(files.map((file) => file.relativePath)),
  );

  return {
    isRead: reading !== null,
    isWhole: reading?.isWhole ?? false,
    readAgain: () => void reload(),
    albums,
    leavingKeys: allLeavingKeys,
    ticks,
    copying,
    askToDelete: deletionQuestion.ask,
    isDeletionBlocked: deletion.isDeleting || organizing.isOrganizing || isTransferring,
    deletion: deletionQuestion,
    organizeFiles: () => void organizing.organizeFiles(),
    isOrganizing: organizing.isOrganizing,
    isOrganizingBlocked: isSending || isTransferring,
    failureReason: deletion.failureReason ?? organizing.failureReason,
  };
}
