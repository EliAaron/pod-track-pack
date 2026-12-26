import { useState } from "react";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { organizeMp3LibraryFiles } from "@/platform/mp3-library";

/** Organizing the MP3 library's files: the way to start it, and how it stands. */
interface FileOrganizing {
  /** Makes the files' planned changes; settles once the list shows the result. */
  organizeFiles: () => Promise<void>;
  /** True from the start until the list shows the result. */
  isOrganizing: boolean;
  /** Why the last organizing left files as they were, in plain words; null when it didn't. */
  failureReason: string | null;
}

/**
 * Returns a way to make the MP3 library's folders and file names match its files' tags, and how that stands.
 *
 * @param reloadAlbums Reads the MP3 library's list again; settles once the new list shows.
 */
export function useFileOrganizing(reloadAlbums: () => Promise<void>): FileOrganizing {
  const libraryId = useMp3LibraryId();
  const [isOrganizing, setIsOrganizing] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const organizeFiles = async (): Promise<void> => {
    setFailureReason(null);
    setIsOrganizing(true);
    const reason = await requestOrganizing(libraryId);
    await reloadAlbums().catch((error: unknown) =>
      console.error("Could not read what is in the MP3 library.", error),
    );
    setIsOrganizing(false);
    setFailureReason(reason);
  };

  return { organizeFiles, isOrganizing, failureReason };
}

/** Asks for the files to be organized. Returns why some weren't; null when all were. */
async function requestOrganizing(libraryId: string): Promise<string | null> {
  try {
    const outcome = await organizeMp3LibraryFiles(libraryId);
    return outcome.isSuccess ? null : outcome.failureReason;
  } catch (error) {
    // The request itself failed, not the organizing
    console.error("Could not organize the MP3 library's files.", error);
    return "The MP3 library's files couldn't be organized.";
  }
}
