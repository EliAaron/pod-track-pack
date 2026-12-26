import { Fragment, memo } from "react";
import type { Channel } from "@shared/channels/channel";
import { AlbumHeadingRow } from "./album-heading-row";
import { describeFileRow, type RenderFileRow } from "./file-row-state";
import { areAllFilesLeaving, getAlbumEntryId } from "./list-entries";
import { getRowKey, type ListedAlbum } from "./listed-file";
import type { CopyingOnRows, ListedFiles } from "./listed-files";

/**
 * Props of `AlbumRows`: with the album, which of the list's files are ticked, which leave, and how the
 * copying shows on their rows. The file being copied is given only to its own album, so the others aren't
 * drawn again as its copying goes on.
 */
interface AlbumRowsProps extends Pick<ListedFiles, "leavingKeys" | "ticks">, CopyingOnRows {
  album: ListedAlbum;
  /** The channel whose album it is; undefined for an album of no channel. */
  channel: Channel | undefined;
  /** How many of the files to send will join the album; 0 for none. */
  toSendCount: number;
  renderFileRow: RenderFileRow;
  /** True while its files are hidden. */
  isCollapsed: boolean;
  /** Called with the album's name to hide or show its files. */
  onCollapsedToggle: (albumName: string) => void;
}

/**
 * An album's rows in a list: its heading (see `AlbumHeadingRow`), then one row per file while it is open
 * (see `FileRow`).
 */
function AlbumRows({
  album,
  leavingKeys,
  ticks,
  channel,
  toSendCount,
  renderFileRow,
  isCollapsed,
  onCollapsedToggle,
  ...copying
}: AlbumRowsProps) {
  return (
    <>
      <AlbumHeadingRow
        entryId={getAlbumEntryId(album)}
        album={album}
        tickedKeys={ticks.tickedKeys}
        isLeaving={areAllFilesLeaving([album], leavingKeys)}
        onFilesTicked={ticks.setFilesTicked}
        channel={channel}
        toSendCount={toSendCount}
        copying={copying}
        isCollapsed={isCollapsed}
        onCollapsedToggle={() => onCollapsedToggle(album.name)}
      />
      {!isCollapsed &&
        album.files.map((file) => (
          <Fragment key={getRowKey(file)}>
            {renderFileRow(describeFileRow(file, { leavingKeys, ticks, copying }))}
          </Fragment>
        ))}
    </>
  );
}

/** `AlbumRows`, drawn again only when something in the album changes. */
export const MemoizedAlbumRows = memo(AlbumRows);
