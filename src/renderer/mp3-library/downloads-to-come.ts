import { useMemo } from "react";
import type { Download } from "@shared/downloads/download";
import { findDestinationLibraryIds } from "@shared/mp3-library/library-destinations";
import { listDownloadsToCome } from "@shared/mp3-library/send-when-ready";
import { useDownloads } from "@/downloads/downloads-status";
import { useDestinationChoices } from "./destination-choices";
import { useMp3LibraryId } from "./mp3-library-id";
import { useMp3LibraryStatus } from "./mp3-library-status";

/**
 * Returns the downloads for the MP3 library whose files are still to come, in the order they were asked
 * for, kept up to date.
 */
export function useDownloadsToCome(): Download[] {
  const libraryId = useMp3LibraryId();
  const downloads = useDownloads();
  const downloadedFiles = useMp3LibraryStatus((status) => status.downloadedFiles);
  const choices = useDestinationChoices();
  return useMemo(
    () =>
      listDownloadsToCome(downloads, downloadedFiles).filter((download) =>
        findDestinationLibraryIds(download, choices).includes(libraryId),
      ),
    [downloads, downloadedFiles, choices, libraryId],
  );
}
