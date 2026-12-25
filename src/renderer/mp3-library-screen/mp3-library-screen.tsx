import { FailureNote } from "@/components/failure-note";
import { ScreenPage } from "@/components/screen-page";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { LibraryRoomBar } from "./library-room-bar";
import { ListArrangementChoice } from "./list-arrangement-choice";
import { Mp3LibraryActionPanel } from "./mp3-library-action-panel";
import { Mp3LibraryFileList } from "./mp3-library-file-list";
import { useFilesInLibrary } from "./use-files-in-library";
import { useFilesToSend } from "./use-files-to-send";

/**
 * The MP3 library screen: where the MP3 library is and its room, how far a sending to it or an organizing
 * of its files is, the files to send (also while it isn't connected), the downloads still coming among
 * them, and what is in it, by album. A sending shows on the files' own rows in both lists.
 */
export function Mp3LibraryScreen() {
  const isKnown = useMp3LibraryStatus((status) => status.isKnown);
  const sendingFailureReason = useMp3LibraryStatus((status) => status.sendingFailureReason);
  const filesToSend = useFilesToSend();
  const filesInLibrary = useFilesInLibrary();
  return (
    <ScreenPage
      title="MP3 library"
      subtitle={
        <Mp3LibraryHeaderNotes
          failureReason={
            sendingFailureReason ?? filesToSend.failureReason ?? filesInLibrary.failureReason
          }
        />
      }
      actions={<ListArrangementChoice />}
    >
      <LibraryRoomBar tickedFiles={filesToSend.ticks.tickedFiles} />
      <Mp3LibraryActionPanel />
      {isKnown && <Mp3LibraryFileList filesToSend={filesToSend} filesInLibrary={filesInLibrary} />}
    </ScreenPage>
  );
}

/** Props of `Mp3LibraryHeaderNotes`. */
interface Mp3LibraryHeaderNotesProps {
  /** Why the last sending, deletion, or organizing left files as they were; null when it didn't. */
  failureReason: string | null;
}

/**
 * The line after the page's name: while the MP3 library is connected its folder, e.g. "F:\Podcasts"; and
 * why the last sending, deletion, or organizing left files as they were, when it did.
 */
function Mp3LibraryHeaderNotes({ failureReason }: Mp3LibraryHeaderNotesProps) {
  const folderPath = useMp3LibraryStatus((status) => status.folderPath);
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {folderPath !== null && (
        <span className="animate-in duration-standard fade-in">
          <bdi>{folderPath}</bdi>
        </span>
      )}
      {failureReason && <FailureNote reason={failureReason} />}
    </span>
  );
}
