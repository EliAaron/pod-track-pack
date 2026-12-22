import { useRef } from "react";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { useGlideIntoPlace } from "@/components/glide-into-place";
import { Mp3LibraryAlbumRows } from "./mp3-library-album-rows";
import { listAlbumEntries, type Mp3LibraryListEntry } from "./mp3-library-list-entries";
import { useAlbumChannels } from "./use-album-channels";
import { useCollapsedAlbums } from "./use-collapsed-albums";

/** Props of `Mp3LibraryAlbumList`. */
interface Mp3LibraryAlbumListProps {
  albums: readonly Mp3LibraryAlbum[];
  /** The ticked files' paths below the MP3 library's folder. */
  tickedPaths: ReadonlySet<string>;
  /** The files whose rows fade out, about to be deleted. */
  leavingPaths: ReadonlySet<string>;
  /** Called to tick or untick files (one file, or all of an album). */
  onFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
}

/**
 * What is in the MP3 library, in a list that scrolls: each album's heading with its files under it (an album
 * can be collapsed to its heading), every row with a tick box. Files about to be deleted fade out; once
 * they have left, the rows after them glide into their new places.
 */
export function Mp3LibraryAlbumList({
  albums,
  tickedPaths,
  leavingPaths,
  onFilesTicked,
}: Mp3LibraryAlbumListProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const { collapsedNames, toggleAlbum } = useCollapsedAlbums();
  const findAlbumChannel = useAlbumChannels();
  const entries = albums.flatMap((album) =>
    listAlbumEntries(album, leavingPaths, collapsedNames.has(album.name)),
  );
  useGlideIntoPlace(contentRef, entries, getEntryId, isEntryLeaving);

  return (
    // Rows leaving move the others (which glide), never the scroll position (see `useGlideIntoPlace`)
    <div className="min-h-0 flex-1 animate-in overflow-y-auto rounded-lg border border-white/10 text-sm duration-standard [overflow-anchor:none] fade-in">
      <div ref={contentRef}>
        {albums.map((album) => (
          <Mp3LibraryAlbumRows
            key={album.name}
            album={album}
            tickedPaths={tickedPaths}
            leavingPaths={leavingPaths}
            onFilesTicked={onFilesTicked}
            channel={findAlbumChannel(album.name)}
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
