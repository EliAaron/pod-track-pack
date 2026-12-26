import { memo } from "react";
import { FailureNote } from "@/components/failure-note";
import { useMp3LibraryOwnAction, useMp3LibraryTransfer } from "@/mp3-library/mp3-library-action";
import { Mp3LibraryActionPanel } from "@/mp3-library/mp3-library-action-panel";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { LibraryRoomBar } from "./library-room-bar";
import { Mp3LibraryFileList } from "./mp3-library-file-list";
import { useMp3LibraryPageFiles, type Mp3LibraryPageFiles } from "./use-mp3-library-page-files";

/**
 * One of several MP3 libraries' pages: a line with its folder and what went wrong, then its content.
 * Memoized: it draws again when its own data changes, not whenever another library's page is shown.
 */
export const Mp3LibraryPage = memo(function Mp3LibraryPage() {
  const files = useMp3LibraryPageFiles();
  return (
    <>
      {/* The line keeps its place while there is nothing to say: what is below stays where it is */}
      <div className="mb-3 min-h-5 shrink-0 text-sm text-muted-foreground">
        <Mp3LibraryPlaceNotes textWhileAway="Not connected" failureReason={files.failureReason} />
      </div>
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

/** Props of `Mp3LibraryPlaceNotes`. */
interface Mp3LibraryPlaceNotesProps {
  /** What stands in the folder's place while the MP3 library isn't connected; nothing without it. */
  textWhileAway?: string;
  /** Why the last sending, deletion, or organizing left files as they were; null when it didn't. */
  failureReason: string | null;
}

/**
 * Where the MP3 library is: while it is connected its folder, e.g. "F:\Podcasts"; and why the last sending,
 * deletion, or organizing left files as they were, when it did.
 */
export function Mp3LibraryPlaceNotes({ textWhileAway, failureReason }: Mp3LibraryPlaceNotesProps) {
  const place = useMp3LibraryStatus((status) =>
    status.isKnown ? (status.folderPath ?? textWhileAway) : undefined,
  );
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {place !== undefined && (
        <span key={place} className="animate-in duration-standard fade-in">
          <bdi>{place}</bdi>
        </span>
      )}
      {failureReason && <FailureNote reason={failureReason} />}
    </span>
  );
}
