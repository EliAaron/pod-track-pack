import { useState } from "react";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { deleteMp3LibraryFiles } from "@/platform/mp3-library";

const NO_PATHS: ReadonlySet<string> = new Set();

/** Deleting files from the MP3 library: the way to start it, and how it stands. */
interface FileDeletion {
  /**
   * Deletes files from the MP3 library, named by their paths below its folder: their rows fade out first.
   * Settles once the list shows what is left.
   */
  deleteFiles: (relativePaths: readonly string[]) => Promise<void>;
  /** The files whose rows fade out now, about to be deleted. */
  leavingPaths: ReadonlySet<string>;
  /** The files of the last deletion, the one in progress too: their rows faded out before they were deleted. */
  deletedPaths: ReadonlySet<string>;
  /** True while a deletion runs. */
  isDeleting: boolean;
  /** Why the last deletion left files in the MP3 library, in plain words; null when it didn't. */
  failureReason: string | null;
}

/**
 * Returns a way to delete files from the MP3 library, and how the deletion stands.
 *
 * @param reloadList Reads the MP3 library's list again; settles once the new list shows.
 */
export function useFileDeletion(reloadList: () => Promise<void>): FileDeletion {
  const libraryId = useMp3LibraryId();
  const [deletedPaths, setDeletedPaths] = useState<ReadonlySet<string>>(NO_PATHS);
  const [isDeleting, setIsDeleting] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const deleteFiles = async (relativePaths: readonly string[]): Promise<void> => {
    setFailureReason(null);
    setDeletedPaths(new Set(relativePaths));
    setIsDeleting(true);
    await waitMilliseconds(MOTION_MILLISECONDS.standard);
    const reason = await requestDeletion(libraryId, relativePaths);
    // The rows stay faded out until the list was read again, so a deleted file's doesn't show once more
    await reloadList().catch((error: unknown) =>
      console.error("Could not read what is in the MP3 library.", error),
    );
    setIsDeleting(false);
    setFailureReason(reason);
  };

  return {
    deleteFiles,
    leavingPaths: isDeleting ? deletedPaths : NO_PATHS,
    deletedPaths,
    isDeleting,
    failureReason,
  };
}

/** Asks for the files to be deleted. Returns why some are still in the MP3 library; null when none is. */
async function requestDeletion(
  libraryId: string,
  relativePaths: readonly string[],
): Promise<string | null> {
  try {
    const outcome = await deleteMp3LibraryFiles(libraryId, [...relativePaths]);
    return outcome.isSuccess ? null : outcome.failureReason;
  } catch (error) {
    // The request itself failed, not the deletion
    console.error("Could not delete from the MP3 library.", error);
    return "The files couldn't be deleted from the MP3 library.";
  }
}

/** Settles after the given time. */
function waitMilliseconds(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
