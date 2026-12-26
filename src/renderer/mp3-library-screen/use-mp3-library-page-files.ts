import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { useFilesInLibrary, type FilesInLibrary } from "./use-files-in-library";
import { useFilesToSend, type FilesToSend } from "./use-files-to-send";

/** The files on an MP3 library's page, with what can be done with them. */
export interface Mp3LibraryPageFiles {
  filesToSend: FilesToSend;
  filesInLibrary: FilesInLibrary;
  /** Why the last sending, deletion, or organizing left files as they were; null when it didn't. */
  failureReason: string | null;
}

/** Returns the files to send to the MP3 library and the ones in it, kept up to date. */
export function useMp3LibraryPageFiles(): Mp3LibraryPageFiles {
  const sendingFailureReason = useMp3LibraryStatus((status) => status.sendingFailureReason);
  const filesToSend = useFilesToSend();
  const filesInLibrary = useFilesInLibrary();
  return {
    filesToSend,
    filesInLibrary,
    failureReason:
      sendingFailureReason ?? filesToSend.failureReason ?? filesInLibrary.failureReason,
  };
}
