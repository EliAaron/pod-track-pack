import { useRef, type RefObject } from "react";
import { toAlbumKey } from "@shared/mp3-library/album-key";
import { useFollowRow } from "@/components/follow-row";
import { useGlideIntoPlace } from "@/components/glide-into-place";
import { MemoizedAlbumRows } from "./album-rows";
import type { RenderFileRow } from "./file-row-state";
import { findCopyingEntryId, listEntries, type ListEntry } from "./list-entries";
import { isCopyingInAlbum, type ListedFiles } from "./listed-files";
import { useAlbumChannels } from "./use-album-channels";
import { useCollapsedAlbums } from "./use-collapsed-albums";

/** Props of `SectionRows`. */
interface SectionRowsProps {
  files: ListedFiles;
  /** How many of the files to send will join each album, by `toAlbumKey`; none when not given. */
  toSendCounts?: ReadonlyMap<string, number>;
  renderFileRow: RenderFileRow;
  /** True for a list whose rows may change places: they glide then too. */
  followsReordering: boolean;
  /** For the element that holds all the rows, inside the area that scrolls. */
  rowsRef: RefObject<HTMLDivElement | null>;
}

/**
 * A list's rows, scrolling under its heading: each album's heading with its files under it (an album can be
 * collapsed to its heading). Files about to leave fade out; once they have left, the rows after them glide
 * into their new places. While files are copied, the list scrolls by itself to the one being copied (see
 * `useFollowRow`).
 */
export function SectionRows({
  files,
  toSendCounts,
  renderFileRow,
  followsReordering,
  rowsRef,
}: SectionRowsProps) {
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const { collapsedNames, toggleAlbum } = useCollapsedAlbums();
  const findAlbumChannel = useAlbumChannels();
  const { albums, leavingKeys, ticks, copying } = files;
  const listRows = { albums, leavingKeys, collapsedNames };
  useGlideIntoPlace(rowsRef, listEntries(listRows), getEntryId, isEntryLeaving, {
    followsReordering,
  });
  useFollowRow(
    scrollAreaRef,
    findCopyingEntryId(listRows, copying.copyingFile?.rowKey ?? null),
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
          <MemoizedAlbumRows
            key={album.name}
            album={album}
            leavingKeys={leavingKeys}
            ticks={ticks}
            {...copying}
            copyingFile={isCopyingInAlbum(album, copying) ? copying.copyingFile : null}
            channel={findAlbumChannel(album.name)}
            toSendCount={toSendCounts?.get(toAlbumKey(album.name)) ?? 0}
            renderFileRow={renderFileRow}
            isCollapsed={collapsedNames.has(album.name)}
            onCollapsedToggle={toggleAlbum}
          />
        ))}
      </div>
    </div>
  );
}

function getEntryId(entry: ListEntry): string {
  return entry.id;
}

function isEntryLeaving(entry: ListEntry): boolean {
  return entry.isLeaving;
}
