import { useRef, type ReactNode } from "react";
import { cn } from "cn";
import { useElementSizeFromFirstPicture } from "@/hooks/use-element-size";
import { LibraryPlaceNote } from "@/mp3-library-lists/library-place-note";
import {
  hasRoomSideBySide,
  ListWidthContext,
  type ListWidth,
} from "@/mp3-library-lists/list-width";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { FilesInLibrarySection } from "./files-in-library-section";
import { FilesToSendSection } from "./files-to-send-section";
import { LIST_ARRANGEMENT_SETTINGS } from "./list-arrangement";
import type { FilesInLibrary } from "./use-files-in-library";
import type { FilesToSend } from "./use-files-to-send";

/**
 * The least width, in pixels, in which lists side by side have headings with room for the words of the
 * ticked files' buttons; in less these buttons are icons.
 */
const NARROWEST_SIDE_BY_SIDE_WITH_WORDS_PIXELS = 1240;

/** Props of `Mp3LibraryFileList`. */
interface Mp3LibraryFileListProps {
  filesToSend: FilesToSend;
  filesInLibrary: FilesInLibrary;
}

/**
 * The screen's two lists, each with its own heading and its own scrolling: the files to send, and what is
 * in the MP3 library. They stand one above the other or, where that is chosen and there is room, side by
 * side. A list without files is left out: the files to send close smoothly after the last one, and a note
 * stands in the MP3 library's place.
 */
export function Mp3LibraryFileList(lists: Mp3LibraryFileListProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const { width: widthPixels } = useElementSizeFromFirstPicture(areaRef);
  const { arrangement } = usePersistentSettingsSection(LIST_ARRANGEMENT_SETTINGS).values;
  const hasFilesInLibrary = lists.filesInLibrary.albums.length > 0;
  const isSideBySide =
    arrangement === "sideBySide" && hasFilesInLibrary && hasRoomSideBySide(widthPixels);
  return (
    <div ref={areaRef} className="flex min-h-0 flex-1 flex-col text-sm">
      {isSideBySide ? (
        <SideBySideLists
          {...lists}
          halfWidth={widthPixels >= NARROWEST_SIDE_BY_SIDE_WITH_WORDS_PIXELS ? "half" : "tightHalf"}
        />
      ) : (
        <StackedLists {...lists} />
      )}
    </div>
  );
}

/**
 * The files to send above, as tall as they need (up to a share of the height while the MP3 library's list
 * shows), and below them what is in the MP3 library, in the rest.
 */
function StackedLists({ filesToSend, filesInLibrary }: Mp3LibraryFileListProps) {
  const hasFilesToSend = filesToSend.albums.length > 0;
  const hasFilesInLibrary = filesInLibrary.albums.length > 0;
  if (!hasFilesToSend && !hasFilesInLibrary) {
    return <FilesPlaceNote files={filesInLibrary} isCompact={false} />;
  }
  return (
    <div className="flex min-h-0 flex-1 animate-in flex-col duration-standard fade-in">
      <FilesToSendSection
        files={filesToSend}
        height={hasFilesInLibrary ? "contentShare" : "content"}
      />
      {hasFilesInLibrary ? (
        <FilesInLibrarySection files={filesInLibrary} />
      ) : (
        <FilesPlaceNote files={filesInLibrary} isCompact />
      )}
    </div>
  );
}

/** Props of `FilesPlaceNote`. */
interface FilesPlaceNoteProps {
  files: FilesInLibrary;
  isCompact: boolean;
}

/** What stands in the place of the MP3 library's files while there are none to show. */
function FilesPlaceNote({ files, isCompact }: FilesPlaceNoteProps) {
  const { isRead, isWhole, readAgain } = files;
  return (
    <LibraryPlaceNote
      isRead={isRead}
      isWhole={isWhole}
      onReadAgain={readAgain}
      isCompact={isCompact}
    />
  );
}

/** Props of `SideBySideLists`. */
interface SideBySideListsProps extends Mp3LibraryFileListProps {
  /** What half the width means for a list here. */
  halfWidth: Exclude<ListWidth, "full">;
}

/**
 * The files to send at the left and the MP3 library at the right, half the width each; without files to
 * send the MP3 library has all of it.
 */
function SideBySideLists({ filesToSend, filesInLibrary, halfWidth }: SideBySideListsProps) {
  const hasFilesToSend = filesToSend.albums.length > 0;
  return (
    <div className="flex min-h-0 flex-1 animate-in duration-standard fade-in">
      <ListWidthContext value={hasFilesToSend ? halfWidth : "full"}>
        <ClosingHalf isOpen={hasFilesToSend}>
          <FilesToSendSection files={filesToSend} height="rest" />
        </ClosingHalf>
        <div className="flex min-w-0 flex-1 flex-col">
          <FilesInLibrarySection files={filesInLibrary} />
        </div>
      </ListWidthContext>
    </div>
  );
}

/** The left half of the width, with a gap at its right; it opens and closes smoothly. */
function ClosingHalf({ isOpen, children }: { isOpen: boolean; children: ReactNode }) {
  return (
    <div
      inert={!isOpen}
      className={cn(
        "flex min-w-0 shrink-0 flex-col overflow-hidden transition-[width,padding,opacity] duration-standard",
        isOpen ? "w-1/2 pr-4" : "w-0 opacity-0",
      )}
    >
      {children}
    </div>
  );
}
