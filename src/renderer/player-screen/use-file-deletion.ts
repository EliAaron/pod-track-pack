import { useState } from "react";
import { MOTION_MILLISECONDS } from "@shared/motion/motion";
import { deletePlayerFiles } from "@/platform/player";

const NO_PATHS: ReadonlySet<string> = new Set();

/** Deleting files from the player: the way to start it, and how it stands. */
interface FileDeletion {
  /**
   * Deletes files from the player, named by their paths below its folder: their rows fade out first.
   * Settles once the list shows what is left.
   */
  deleteFiles: (relativePaths: readonly string[]) => Promise<void>;
  /** The files whose rows fade out now, about to be deleted. */
  leavingPaths: ReadonlySet<string>;
  /** True while a deletion runs. */
  isDeleting: boolean;
  /** Why the last deletion left files on the player, in plain words; null when it didn't. */
  failureReason: string | null;
}

/**
 * Returns a way to delete files from the player, and how the deletion stands.
 *
 * @param reloadAlbums Reads the player's list again; settles once the new list shows.
 */
export function useFileDeletion(reloadAlbums: () => Promise<void>): FileDeletion {
  const [leavingPaths, setLeavingPaths] = useState<ReadonlySet<string>>(NO_PATHS);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const deleteFiles = async (relativePaths: readonly string[]): Promise<void> => {
    setFailureReason(null);
    setLeavingPaths(new Set(relativePaths));
    await waitMilliseconds(MOTION_MILLISECONDS.standard);
    const reason = await requestDeletion(relativePaths);
    // The rows stay marked until the list was read again, so a deleted file's row doesn't show once more
    await reloadAlbums().catch((error: unknown) =>
      console.error("Could not read what is on the player.", error),
    );
    setLeavingPaths(NO_PATHS);
    setFailureReason(reason);
  };

  return { deleteFiles, leavingPaths, isDeleting: leavingPaths.size > 0, failureReason };
}

/** Asks for the files to be deleted. Returns why some are still on the player; null when none is. */
async function requestDeletion(relativePaths: readonly string[]): Promise<string | null> {
  try {
    const outcome = await deletePlayerFiles([...relativePaths]);
    return outcome.isSuccess ? null : outcome.failureReason;
  } catch (error) {
    // The request itself failed, not the deletion
    console.error("Could not delete from the player.", error);
    return "The files couldn't be deleted from the player.";
  }
}

/** Settles after the given time. */
function waitMilliseconds(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
