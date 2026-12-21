import { useRef } from "react";
import type { PlayerAlbum } from "@shared/player/player";
import { useGlideIntoPlace } from "@/components/glide-into-place";
import { PlayerAlbumRows } from "./player-album-rows";
import { listAlbumEntries, type PlayerListEntry } from "./player-list-entries";
import { useAlbumChannels } from "./use-album-channels";
import { useCollapsedAlbums } from "./use-collapsed-albums";

/** Props of `PlayerAlbumList`. */
interface PlayerAlbumListProps {
  albums: readonly PlayerAlbum[];
  /** The ticked files' paths below the player's folder. */
  tickedPaths: ReadonlySet<string>;
  /** The files whose rows fade out, about to be deleted. */
  leavingPaths: ReadonlySet<string>;
  /** Called to tick or untick files (one file, or all of an album). */
  onFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
}

/**
 * What is on the player, in a list that scrolls: each album's heading with its files under it (an album
 * can be collapsed to its heading), every row with a tick box. Files about to be deleted fade out; once
 * they have left, the rows after them glide into their new places.
 */
export function PlayerAlbumList({
  albums,
  tickedPaths,
  leavingPaths,
  onFilesTicked,
}: PlayerAlbumListProps) {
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
          <PlayerAlbumRows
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

function getEntryId(entry: PlayerListEntry): string {
  return entry.id;
}

function isEntryLeaving(entry: PlayerListEntry): boolean {
  return entry.isLeaving;
}
