import { memo } from "react";
import { useMp3LibraryOwnAction, useMp3LibraryTransfer } from "@/mp3-library/mp3-library-action";
import { Mp3LibraryActionPanel } from "@/mp3-library/mp3-library-action-panel";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { LibraryRoomBar } from "./library-room-bar";
import { Mp3LibraryFileList } from "./mp3-library-file-list";
import { Mp3LibraryPlaceLine } from "./mp3-library-place-notes";
import { useMp3LibraryPageFiles, type Mp3LibraryPageFiles } from "./use-mp3-library-page-files";

/**
 * One of several MP3 libraries' pages: a line with where it is and what went wrong, then its content.
 * Memoized: it draws again when its own data changes, not whenever another library's page is shown.
 */
export const Mp3LibraryPage = memo(function Mp3LibraryPage() {
  const files = useMp3LibraryPageFiles();
  return (
    <>
      <Mp3LibraryPlaceLine failureReason={files.failureReason} />
      <Mp3LibraryPageContent files={files} />
    </>
  );
});

/** Props of `Mp3LibraryPageContent`. */
interface Mp3LibraryPageContentProps {
  files: Mp3LibraryPageFiles;
}

/**
 * What an MP3 library's page shows: its room, how far the work with its files is (a sending, an organizing,
 * or a copying between it and another library), the files to send, and what is in it.
 */
export function Mp3LibraryPageContent({ files }: Mp3LibraryPageContentProps) {
  const isKnown = useMp3LibraryStatus((status) => status.isKnown);
  const libraryId = useMp3LibraryId();
  const ownAction = useMp3LibraryOwnAction(libraryId);
  const transfer = useMp3LibraryTransfer(libraryId);
  const { filesToSend, filesInLibrary } = files;
  return (
    <>
      <LibraryRoomBar filesToSend={filesToSend} />
      <Mp3LibraryActionPanel action={ownAction ?? transfer} />
      {isKnown && <Mp3LibraryFileList filesToSend={filesToSend} filesInLibrary={filesInLibrary} />}
    </>
  );
}
