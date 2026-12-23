import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import type { ListedFiles } from "./listed-files";
import { useFileDeletion } from "./use-file-deletion";
import { useFileOrganizing } from "./use-file-organizing";
import { useMp3LibraryAlbums } from "./use-mp3-library-albums";
import { useTickedMp3LibraryFiles } from "./use-ticked-mp3-library-files";

/** What is in the MP3 library, with its ticks and what can be done with it. */
export interface FilesInLibrary extends ListedFiles {
  /** True once the MP3 library's folder was read, while it is connected. */
  isRead: boolean;
  /** Deletes the ticked files from the MP3 library, for good. */
  deleteTickedFiles: () => void;
  /** Makes the files' planned changes. */
  organizeFiles: () => void;
  isOrganizing: boolean;
  /** True while files can't be deleted: a deletion or an organizing runs. */
  isDeletionBlocked: boolean;
  /** True while files can't be organized: files are sent to the MP3 library. */
  isOrganizingBlocked: boolean;
  /** Why the last deletion or organizing left files as they were, in plain words; null when it didn't. */
  failureReason: string | null;
}

/** Returns what is in the MP3 library, kept up to date while it is connected. */
export function useFilesInLibrary(): FilesInLibrary {
  const { albums, reloadAlbums } = useMp3LibraryAlbums();
  const ticks = useTickedMp3LibraryFiles(albums);
  const deletion = useFileDeletion(reloadAlbums);
  const organizing = useFileOrganizing(reloadAlbums);
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);

  const deleteTickedFiles = () => {
    const relativePaths = ticks.tickedFiles.map((file) => file.relativePath);
    void deletion.deleteFiles(relativePaths).then(ticks.clearTicks);
  };

  return {
    isRead: albums !== null,
    albums: albums ?? [],
    leavingPaths: deletion.leavingPaths,
    ticks,
    deleteTickedFiles,
    organizeFiles: () => void organizing.organizeFiles(),
    isOrganizing: organizing.isOrganizing,
    isDeletionBlocked: deletion.isDeleting || organizing.isOrganizing,
    isOrganizingBlocked: isSending,
    failureReason: deletion.failureReason ?? organizing.failureReason,
  };
}
