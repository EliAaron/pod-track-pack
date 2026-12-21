import { useState } from "react";
import { organizePlayerFiles } from "@/platform/player";

/** Organizing the player's files: the way to start it, and how it stands. */
interface FileOrganizing {
  /** Makes the files' planned changes; settles once the list shows the result. */
  organizeFiles: () => Promise<void>;
  /** True from the start until the list shows the result. */
  isOrganizing: boolean;
  /** Why the last organizing left files as they were, in plain words; null when it didn't. */
  failureReason: string | null;
}

/**
 * Returns a way to make the player's folders and file names match its files' tags, and how that stands.
 *
 * @param reloadAlbums Reads the player's list again; settles once the new list shows.
 */
export function useFileOrganizing(reloadAlbums: () => Promise<void>): FileOrganizing {
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const organizeFiles = async (): Promise<void> => {
    setFailureReason(null);
    setIsOrganizing(true);
    const reason = await requestOrganizing();
    await reloadAlbums().catch((error: unknown) =>
      console.error("Could not read what is on the player.", error),
    );
    setIsOrganizing(false);
    setFailureReason(reason);
  };

  return { organizeFiles, isOrganizing, failureReason };
}

/** Asks for the files to be organized. Returns why some weren't; null when all were. */
async function requestOrganizing(): Promise<string | null> {
  try {
    const outcome = await organizePlayerFiles();
    return outcome.isSuccess ? null : outcome.failureReason;
  } catch (error) {
    // The request itself failed, not the organizing
    console.error("Could not organize the player's files.", error);
    return "The player's files couldn't be organized.";
  }
}
