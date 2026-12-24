import type { Channel } from "@shared/channels/channel";
import { AlbumHeadingRow } from "./album-heading-row";
import { FileRow } from "./file-row";
import { getRowKey, type ListedAlbum } from "./listed-file";
import type { ListedFiles } from "./listed-files";
import {
  areAllFilesLeaving,
  getAlbumEntryId,
  getFileEntryId,
  type FileSectionId,
} from "./mp3-library-list-entries";

/** Props of `Mp3LibraryAlbumRows`. */
interface Mp3LibraryAlbumRowsProps {
  /** The list the album shows in. */
  sectionId: FileSectionId;
  album: ListedAlbum;
  /** The list's files: which are ticked, which leave, how the sending shows on their rows, and deleting. */
  files: ListedFiles;
  /** The channel whose album it is; undefined for an album of no channel. */
  channel: Channel | undefined;
  /** How many of the files to send will join the album; 0 for none. */
  toSendCount: number;
  /** True while its files are hidden. */
  isCollapsed: boolean;
  /** Called to hide or show its files. */
  onCollapsedToggle: () => void;
}

/**
 * An album's rows in one of the MP3 library screen's lists: its heading (see `AlbumHeadingRow`), then one row
 * per file while it is open (see `FileRow`).
 */
export function Mp3LibraryAlbumRows({
  sectionId,
  album,
  files: { leavingKeys, ticks, sending, askToDelete, isDeletionBlocked },
  channel,
  toSendCount,
  isCollapsed,
  onCollapsedToggle,
}: Mp3LibraryAlbumRowsProps) {
  const isToSend = sectionId === "toSend";
  return (
    <>
      <AlbumHeadingRow
        entryId={getAlbumEntryId(sectionId, album)}
        album={album}
        tickedKeys={ticks.tickedKeys}
        isLeaving={areAllFilesLeaving([album], leavingKeys)}
        onFilesTicked={ticks.setFilesTicked}
        channel={channel}
        toSendCount={toSendCount}
        sending={sending}
        isToSend={isToSend}
        isCollapsed={isCollapsed}
        onCollapsedToggle={onCollapsedToggle}
      />
      {!isCollapsed &&
        album.files.map((file) => {
          const rowKey = getRowKey(file);
          return (
            <FileRow
              key={rowKey}
              entryId={getFileEntryId(sectionId, file)}
              file={file}
              isToSend={isToSend}
              isTicked={ticks.tickedKeys.has(rowKey)}
              isLeaving={leavingKeys.has(rowKey)}
              sending={sending}
              isDeletionBlocked={isDeletionBlocked}
              onTickedChange={(isTicked) => ticks.setFilesTicked([rowKey], isTicked)}
              onDelete={() => askToDelete([file])}
            />
          );
        })}
    </>
  );
}
