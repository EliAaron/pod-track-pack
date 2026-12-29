import { memo } from "react";
import { useMp3LibraryOwnAction, useMp3LibraryTransfer } from "@/mp3-library/mp3-library-action";
import { Mp3LibraryActionPanel } from "@/mp3-library/mp3-library-action-panel";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { LibraryRoomBar } from "./library-room-bar";
import { Mp3LibraryFileList } from "./mp3-library-file-list";
import { Mp3LibraryPlaceLine } from "./mp3-library-place-notes";
import { useMp3LibraryPageFiles } from "./use-mp3-library-page-files";

/**
 * An MP3 library's page: a line with where it is, what went wrong, and its settings; its room; how far the
 * work with its files is (a sending, an organizing, or a copying between it and another library); the files
 * to send; and what is in it. Memoized: it draws again when its own data changes, not whenever another
 * library's page is shown.
 */
export const Mp3LibraryPage = memo(function Mp3LibraryPage() {
  const isKnown = useMp3LibraryStatus((status) => status.isKnown);
  const libraryId = useMp3LibraryId();
  const ownAction = useMp3LibraryOwnAction(libraryId);
  const transfer = useMp3LibraryTransfer(libraryId);
  const { filesToSend, filesInLibrary, failureReason } = useMp3LibraryPageFiles();
  return (
    <>
      <Mp3LibraryPlaceLine failureReason={failureReason} />
      <LibraryRoomBar filesToSend={filesToSend} />
      <Mp3LibraryActionPanel action={ownAction ?? transfer} />
      {isKnown && <Mp3LibraryFileList filesToSend={filesToSend} filesInLibrary={filesInLibrary} />}
    </>
  );
});
