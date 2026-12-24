import { useMemo } from "react";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import type { SendingOnRows } from "./listed-files";

const NO_KEYS: ReadonlySet<string> = new Set();

/** How a list's rows are told apart where that isn't by their files' paths. */
interface RowNaming {
  /** The files the list shows ahead of their arrival, by their rows' keys; none when not given. */
  arrivingKeys?: ReadonlySet<string>;
  /** The keys of the rows whose key isn't their file's path, by that path; none when not given. */
  rowKeysByPath?: ReadonlyMap<string, string>;
}

/**
 * Returns how the sending shows on a list's rows, kept up to date: the file being copied with how far its
 * copy is, and the files the last sending copied, each named by its row's key.
 */
export function useSendingOnRows({
  arrivingKeys = NO_KEYS,
  rowKeysByPath,
}: RowNaming = {}): SendingOnRows {
  const copyingFile = useMp3LibraryStatus((status) => status.sending?.currentFile ?? null);
  const sentFiles = useMp3LibraryStatus((status) => status.sentFiles);
  return useMemo(() => {
    const toRowKey = (relativePath: string) => rowKeysByPath?.get(relativePath) ?? relativePath;
    return {
      copyingFile: copyingFile && {
        rowKey: toRowKey(copyingFile.relativePath),
        copiedFraction:
          copyingFile.sizeBytes > 0 ? copyingFile.copiedBytes / copyingFile.sizeBytes : 0,
      },
      sentKeys: new Set(sentFiles.map((file) => toRowKey(file.relativePath))),
      arrivingKeys,
    };
  }, [copyingFile, sentFiles, arrivingKeys, rowKeysByPath]);
}
