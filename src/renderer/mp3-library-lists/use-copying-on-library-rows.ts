import { useMemo } from "react";
import { useListFromMp3Libraries, useMp3LibraryStatusOf } from "@/mp3-library/mp3-library-status";
import { findFileCopiedIn, findFileCopiedOut, listPathsCopiedOut } from "./copied-files";
import { describeCopyingRow, type CopyingOnRows } from "./listed-files";

/** What is known of an MP3 library's files besides its status; files are named by their paths. */
interface LibraryRowFacts {
  /** The files the list shows ahead of their arrival. */
  arrivingPaths: ReadonlySet<string>;
  /** The files that were deleted from the library by hand: these leave as deleted, not as copied. */
  deletedPaths: ReadonlySet<string>;
}

/**
 * Returns how the copying of files shows on the rows of an MP3 library's list, kept up to date: the file
 * that is copied into the library or from it to another one, and what the last copying brought and took.
 * In this list a file's row is told apart by the file's path.
 */
export function useCopyingOnLibraryRows(
  libraryId: string,
  { arrivingPaths, deletedPaths }: LibraryRowFacts,
): CopyingOnRows {
  const fileCopiedIn = useMp3LibraryStatusOf(libraryId, findFileCopiedIn);
  const fileCopiedOut = useMp3LibraryStatusOf(libraryId, findFileCopiedOut);
  const arrivedFiles = useMp3LibraryStatusOf(libraryId, (status) => status.arrivedFiles);
  const pathsCopiedOut = useListFromMp3Libraries((libraries) =>
    listPathsCopiedOut(libraries, libraryId),
  );
  const copyingFile = useMemo(() => {
    if (fileCopiedIn) {
      return describeCopyingRow(fileCopiedIn.relativePath, fileCopiedIn, "arriving");
    }
    return (
      fileCopiedOut &&
      describeCopyingRow(fileCopiedOut.sourceRelativePath, fileCopiedOut, "outgoing")
    );
  }, [fileCopiedIn, fileCopiedOut]);
  const copiedOutKeys = useMemo(
    () => new Set(pathsCopiedOut.filter((path) => !deletedPaths.has(path))),
    [pathsCopiedOut, deletedPaths],
  );
  const arrivedKeys = useMemo(
    () => new Set(arrivedFiles.map((file) => file.relativePath)),
    [arrivedFiles],
  );

  return { copyingFile, copiedOutKeys, arrivedKeys, arrivingKeys: arrivingPaths };
}
