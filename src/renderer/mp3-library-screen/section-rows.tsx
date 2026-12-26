import { useRef, type RefObject } from "react";
import { useFollowRow } from "@/components/follow-row";
import { useGlideIntoPlace } from "@/components/glide-into-place";
import { toAlbumKey } from "@shared/mp3-library/album-key";
import type { ListedFiles } from "./listed-files";
import { Mp3LibraryAlbumRows } from "./mp3-library-album-rows";
import {
  findCopyingEntryId,
  listSectionEntries,
  type FileSectionId,
  type Mp3LibraryListEntry,
} from "./mp3-library-list-entries";
import { useAlbumChannels } from "./use-album-channels";
import { useCollapsedAlbums } from "./use-collapsed-albums";

/** Props of `SectionRows`. */
interface SectionRowsProps {
  sectionId: FileSectionId;
  files: ListedFiles;
  /** How many of the files to send will join each album, by `toAlbumKey`; none when not given. */
  toSendCounts?: ReadonlyMap<string, number>;
  /** For the element that holds all the rows, inside the area that scrolls. */
  rowsRef: RefObject<HTMLDivElement | null>;
}

/**
 * The rows of one of the MP3 library screen's lists, scrolling under its heading: each album's heading with
 * its files under it (an album can be collapsed to its heading). Files about to leave fade out; once they
 * have left, the rows after them glide into their new places, as do the files to send that change places.
 * During a sending the list scrolls by itself to the file being copied (see `useFollowRow`).
 */
export function SectionRows({ sectionId, files, toSendCounts, rowsRef }: SectionRowsProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { collapsedNames, toggleAlbum } = useCollapsedAlbums();
  const findAlbumChannel = useAlbumChannels();
  const { albums, leavingKeys, sending } = files;
  const listRows = { sectionId, albums, leavingKeys, collapsedNames };
  // A download's row takes its file's place by name once the file is there
  useGlideIntoPlace(rowsRef, listSectionEntries(listRows), getEntryId, isEntryLeaving, {
    followsReordering: sectionId === "toSend",
  });
  useFollowRow(
    scrollAreaRef,
    findCopyingEntryId(listRows, sending.copyingFile?.rowKey ?? null),
    leavingKeys.size > 0,
  );
  return (
    // Rows leaving move the others (which glide), never the scroll position (see `useGlideIntoPlace`)
    <div
      ref={scrollAreaRef}
      className="relative min-h-0 flex-1 overflow-y-auto [overflow-anchor:none]"
    >
      <div ref={rowsRef}>
        {albums.map((album) => (
          <Mp3LibraryAlbumRows
            key={album.name}
            sectionId={sectionId}
            album={album}
            files={files}
            channel={findAlbumChannel(album.name)}
            toSendCount={toSendCounts?.get(toAlbumKey(album.name)) ?? 0}
            isCollapsed={collapsedNames.has(album.name)}
            onCollapsedToggle={() => toggleAlbum(album.name)}
          />
        ))}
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
