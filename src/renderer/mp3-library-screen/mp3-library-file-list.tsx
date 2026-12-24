import { FilesInLibrarySection } from "./files-in-library-section";
import { FilesToSendSection } from "./files-to-send-section";
import { LibraryPlaceNote } from "./library-place-note";
import type { FilesInLibrary } from "./use-files-in-library";
import type { FilesToSend } from "./use-files-to-send";

/** Props of `Mp3LibraryFileList`. */
interface Mp3LibraryFileListProps {
  filesToSend: FilesToSend;
  filesInLibrary: FilesInLibrary;
}

/**
 * The screen's two lists, one above the other, each with its own heading and its own scrolling: the files
 * to send, as tall as they need (up to a share of the height while the MP3 library's list shows), and
 * below them what is in the MP3 library, in the rest. A list without files is left out: the files to send
 * close smoothly after the last one, and a note stands in the MP3 library's place.
 */
export function Mp3LibraryFileList({ filesToSend, filesInLibrary }: Mp3LibraryFileListProps) {
  const hasFilesToSend = filesToSend.albums.length > 0;
  const hasFilesInLibrary = filesInLibrary.albums.length > 0;
  if (!hasFilesToSend && !hasFilesInLibrary) {
    return <LibraryPlaceNote isRead={filesInLibrary.isRead} isCompact={false} />;
  }
  return (
    <div className="flex min-h-0 flex-1 animate-in flex-col text-sm duration-standard fade-in">
      <FilesToSendSection files={filesToSend} isAboveLibraryList={hasFilesInLibrary} />
      {hasFilesInLibrary ? (
        <FilesInLibrarySection files={filesInLibrary} />
      ) : (
        <LibraryPlaceNote isRead={filesInLibrary.isRead} isCompact />
      )}
    </div>
  );
}
