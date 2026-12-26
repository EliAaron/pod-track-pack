import { useMemo } from "react";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { describeCopyingRow, type CopyingOnRows } from "@/mp3-library-lists/listed-files";

const NO_KEYS: ReadonlySet<string> = new Set();

/**
 * Returns how the sending shows on the rows of the To send list, kept up to date: the file being sent with
 * how far its copy is, and the files the last sending copied.
 *
 * @param rowKeysByPath The keys of the rows whose key isn't their file's path, by that path.
 */
export function useSendingOnRows(rowKeysByPath: ReadonlyMap<string, string>): CopyingOnRows {
  const sentFile = useMp3LibraryStatus((status) => status.sending?.currentFile ?? null);
  const arrivedFiles = useMp3LibraryStatus((status) => status.arrivedFiles);
  const copyingFile = useMemo(
    () =>
      sentFile &&
      describeCopyingRow(
        findRowKey(rowKeysByPath, sentFile.sourceRelativePath),
        sentFile,
        "outgoing",
      ),
    [sentFile, rowKeysByPath],
  );
  const copiedOutKeys = useMemo(
    () =>
      new Set(
        arrivedFiles
          .filter((file) => file.sourceLibraryId === null)
          .map((file) => findRowKey(rowKeysByPath, file.sourceRelativePath)),
      ),
    [arrivedFiles, rowKeysByPath],
  );

  return { copyingFile, copiedOutKeys, arrivedKeys: NO_KEYS, arrivingKeys: NO_KEYS };
}

function findRowKey(rowKeysByPath: ReadonlyMap<string, string>, waitingPath: string): string {
  return rowKeysByPath.get(waitingPath) ?? waitingPath;
}
