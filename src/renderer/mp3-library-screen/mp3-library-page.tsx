import { memo } from "react";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { FailureNote } from "@/components/failure-note";
import { useMp3LibraryOwnAction, useMp3LibraryTransfer } from "@/mp3-library/mp3-library-action";
import { Mp3LibraryActionPanel } from "@/mp3-library/mp3-library-action-panel";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { LibraryRoomBar } from "./library-room-bar";
import { LibrarySharing } from "./library-sharing";
import { Mp3LibraryFileList } from "./mp3-library-file-list";
import { useMp3LibraryPageFiles, type Mp3LibraryPageFiles } from "./use-mp3-library-page-files";

/**
 * One of several MP3 libraries' pages: a line with where it is and what went wrong, then its content.
 * Memoized: it draws again when its own data changes, not whenever another library's page is shown.
 */
export const Mp3LibraryPage = memo(function Mp3LibraryPage() {
  const files = useMp3LibraryPageFiles();
  return (
    <>
      {/* The line keeps its height, with buttons in it or without: what is below stays where it is */}
      <div className="mb-2 flex min-h-6 shrink-0 items-center text-sm text-muted-foreground">
        <Mp3LibraryPlaceNotes saysWhenAway failureReason={files.failureReason} />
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
  /** True to say so while the MP3 library isn't connected; otherwise nothing stands there then. */
  saysWhenAway?: boolean;
  /** Why the last sending, deletion, or organizing left files as they were; null when it didn't. */
  failureReason: string | null;
}

/**
 * Where the MP3 library is, while it is connected, e.g. "F:\Podcasts", with its sharing where it can be
 * shared; and why the last sending, deletion, or organizing left files as they were, when it did.
 */
export function Mp3LibraryPlaceNotes({
  saysWhenAway = false,
  failureReason,
}: Mp3LibraryPlaceNotesProps) {
  const place = useMp3LibraryStatus((status) => describePlace(status, saysWhenAway));
  const isSharingOffered = useMp3LibraryStatus(
    ({ presence, abilities }) => presence === "connected" && abilities.canBeShared,
  );
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {place !== null && (
        <span key={place} className="animate-in duration-standard fade-in">
          <bdi>{place}</bdi>
        </span>
      )}
      {isSharingOffered && <LibrarySharing />}
      {failureReason && <FailureNote reason={failureReason} />}
    </span>
  );
}

/** Writes where the MP3 library is, or that it isn't connected where that is to be said; null for nothing. */
function describePlace(
  { isKnown, presence, location, absenceReason }: Mp3LibraryStatus,
  saysWhenAway: boolean,
): string | null {
  if (!isKnown) {
    return null;
  }
  if (presence === "connected") {
    return location;
  }
  return saysWhenAway ? (absenceReason ?? "Not connected") : null;
}
