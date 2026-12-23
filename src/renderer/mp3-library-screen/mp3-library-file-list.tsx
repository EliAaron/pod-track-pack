import { useRef } from "react";
import { useGlideIntoPlace } from "@/components/glide-into-place";
import { FilesInLibrarySection } from "./files-in-library-section";
import { FilesToSendSection } from "./files-to-send-section";
import { LibraryPlaceNote } from "./library-place-note";
import { listSectionEntries, type Mp3LibraryListEntry } from "./mp3-library-list-entries";
import { useCollapsedAlbums } from "./use-collapsed-albums";
import type { FilesInLibrary } from "./use-files-in-library";
import type { FilesToSend } from "./use-files-to-send";

/** Props of `Mp3LibraryFileList`. */
interface Mp3LibraryFileListProps {
  filesToSend: FilesToSend;
  filesInLibrary: FilesInLibrary;
}

/**
 * The files to send, and below them what is in the MP3 library, in one list that scrolls: each album's
 * heading with its files under it (an album can be collapsed to its heading), every row with a tick box.
 * Files about to leave fade out; once they have left, the rows after them glide into their new places. A
 * section without files is left out, and a note stands in the MP3 library's place.
 */
export function Mp3LibraryFileList({ filesToSend, filesInLibrary }: Mp3LibraryFileListProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const collapsedToSend = useCollapsedAlbums();
  const collapsedInLibrary = useCollapsedAlbums();
  const hasFilesToSend = filesToSend.albums.length > 0;
  const hasFilesInLibrary = filesInLibrary.albums.length > 0;
  const entries = [
    ...(hasFilesToSend
      ? listSectionEntries({ sectionId: "toSend", ...filesToSend, ...collapsedToSend })
      : []),
    ...(hasFilesInLibrary
      ? listSectionEntries({ sectionId: "inLibrary", ...filesInLibrary, ...collapsedInLibrary })
      : []),
  ];
  useGlideIntoPlace(contentRef, entries, getEntryId, isEntryLeaving);

  if (!hasFilesToSend && !hasFilesInLibrary) {
    return <LibraryPlaceNote isRead={filesInLibrary.isRead} isCompact={false} />;
  }
  return (
    // Rows leaving move the others (which glide), never the scroll position (see `useGlideIntoPlace`)
    <div className="min-h-0 flex-1 animate-in overflow-y-auto rounded-lg border border-white/10 text-sm duration-standard [overflow-anchor:none] fade-in">
      <div ref={contentRef}>
        {hasFilesToSend && (
          <FilesToSendSection files={filesToSend} collapsedAlbums={collapsedToSend} />
        )}
        {hasFilesInLibrary ? (
          <FilesInLibrarySection
            files={filesInLibrary}
            albumsToSend={filesToSend.albums}
            collapsedAlbums={collapsedInLibrary}
          />
        ) : (
          <LibraryPlaceNote isRead={filesInLibrary.isRead} isCompact />
        )}
      </div>
    </div>
  );
}

function getEntryId(entry: Mp3LibraryListEntry): string {
  return entry.id;
}

function isEntryLeaving(entry: Mp3LibraryListEntry): boolean {
  return entry.isLeaving;
}
