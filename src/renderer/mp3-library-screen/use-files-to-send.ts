import { useState } from "react";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { useFadingDepartures } from "@/hooks/use-fading-departures";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { deleteWaitingFiles } from "@/platform/mp3-library";
import type { ListedFiles } from "./listed-files";
import { useTickedMp3LibraryFiles } from "./use-ticked-mp3-library-files";

/** The files that wait to be sent to the MP3 library, with their ticks and what can be done with them. */
export interface FilesToSend extends ListedFiles {
  /** Moves the ticked files to the Recycle Bin without sending them. */
  deleteTickedFiles: () => void;
  isDeleting: boolean;
  /** Why the last deletion left files, in plain words; null when it didn't. */
  failureReason: string | null;
}

/** Returns the files that wait to be sent, kept up to date; one that was sent or deleted fades out. */
export function useFilesToSend(): FilesToSend {
  const albums = useMp3LibraryStatus((status) => status.waitingFiles.albums);
  const { shownList: shownAlbums, leavingKeys } = useFadingDepartures(albums, listFilePaths);
  const ticks = useTickedMp3LibraryFiles(albums);
  const [isDeleting, setIsDeleting] = useState(false);
  const [failureReason, setFailureReason] = useState<string | null>(null);

  const deleteTickedFiles = () => {
    setIsDeleting(true);
    setFailureReason(null);
    deleteWaitingFiles(ticks.tickedFiles.map((file) => file.relativePath))
      .then((outcome) => setFailureReason(outcome.isSuccess ? null : outcome.failureReason))
      .catch((error: unknown) => {
        console.error("Could not delete the files to send.", error);
        setFailureReason("The files couldn't be deleted.");
      })
      .finally(() => setIsDeleting(false));
  };

  return {
    albums: shownAlbums,
    leavingPaths: leavingKeys,
    ticks,
    deleteTickedFiles,
    isDeleting,
    failureReason,
  };
}

function listFilePaths(albums: readonly Mp3LibraryAlbum[]): string[] {
  return albums.flatMap((album) => album.files.map((file) => file.relativePath));
}
