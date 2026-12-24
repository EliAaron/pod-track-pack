import { useMemo } from "react";
import type { Download } from "@shared/downloads/download";
import { listDownloadsToCome } from "@shared/mp3-library/send-when-ready";
import { useDownloads } from "@/downloads/downloads-status";
import { useMp3LibraryStatus } from "./mp3-library-status";

/**
 * Returns the downloads for the MP3 library whose files are still to come, in the order they were asked
 * for, kept up to date.
 */
export function useDownloadsToCome(): Download[] {
  const downloads = useDownloads();
  const downloadedFiles = useMp3LibraryStatus((status) => status.downloadedFiles);
  return useMemo(
    () => listDownloadsToCome(downloads, downloadedFiles),
    [downloads, downloadedFiles],
  );
}
