import { ChevronRight } from "lucide-react";
import { cn } from "cn";
import type { Channel } from "@shared/channels/channel";
import { ChannelPicture } from "@/channels/channel-picture";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { formatCount } from "@/format/formats";
import { FileListRow } from "./file-list-row";
import { describeListSize } from "./list-size";
import { getRowKey, type ListedAlbum, type ListedFile } from "./listed-file";
import { leaveOutArrivingFiles, leaveOutDownloads, type SendingOnRows } from "./listed-files";
import { NewFilesMark } from "./new-files-mark";
import { RowFill, type RowFilling } from "./row-fill";

/** What the heading says above the files that lie directly in the MP3 library's folder, in no album. */
const LOOSE_FILES_LABEL = "No album";

/** Props of `AlbumHeadingRow`. */
interface AlbumHeadingRowProps {
  entryId: string;
  album: ListedAlbum;
  /** The ticked files, by `getRowKey`. */
  tickedKeys: ReadonlySet<string>;
  isLeaving: boolean;
  /** Called to tick or untick files, named by their row keys. */
  onFilesTicked: (rowKeys: readonly string[], isTicked: boolean) => void;
  /** The channel whose album it is; undefined for an album of no channel. */
  channel: Channel | undefined;
  /** How many of the files to send will join the album; 0 for none. */
  toSendCount: number;
  /** How the sending shows on the list's rows. */
  sending: SendingOnRows;
  /** True for an album of the files to send; false for one in the MP3 library. */
  isToSend: boolean;
  isCollapsed: boolean;
  onCollapsedToggle: () => void;
}

/**
 * An album's heading: the button that hides or shows its files, a tick box for all of them (half-ticked
 * while only some are), its channel's picture, its name, how many files will join it (e.g. "+2") and how
 * many the last sending brought (e.g. "2 new"), and how many it has, what they take, and how many more
 * are being downloaded. While it is collapsed, the copying of one of its files fills the heading instead
 * of the file's hidden row.
 */
export function AlbumHeadingRow({
  entryId,
  album,
  tickedKeys,
  isLeaving,
  onFilesTicked,
  channel,
  toSendCount,
  sending,
  isToSend,
  isCollapsed,
  onCollapsedToggle,
}: AlbumHeadingRowProps) {
  const albumLabel = album.name === "" ? LOOSE_FILES_LABEL : album.name;
  // The album's own files: one shown ahead of its arrival isn't counted or ticked yet
  const ownFiles = leaveOutArrivingFiles(album.files, sending);
  const ownKeys = ownFiles.map(getRowKey);
  return (
    <FileListRow
      entryId={entryId}
      isLeaving={isLeaving}
      isLeavingSent={isToSend && album.files.every((file) => sending.sentKeys.has(getRowKey(file)))}
      // An album none of whose files is there yet joins the list by itself
      isOpening={leaveOutDownloads(ownFiles).length === 0}
      fill={
        <RowFill
          tone={isToSend ? "outgoing" : "arriving"}
          filling={isCollapsed && !isLeaving ? readFilling(album, sending) : null}
          hasEndedWell={(rowKey) => sending.sentKeys.has(rowKey)}
        />
      }
      className="bg-white/5 pl-1 font-medium hover:bg-white/10"
    >
      <CollapseButton label={albumLabel} isCollapsed={isCollapsed} onToggle={onCollapsedToggle} />
      <TickAllCheckbox
        label={`All files: ${albumLabel}`}
        showsLabel={false}
        tickedCount={ownKeys.filter((rowKey) => tickedKeys.has(rowKey)).length}
        totalCount={ownKeys.length}
        onChange={(isTicked) => onFilesTicked(ownKeys, isTicked)}
      />
      <ChannelPicture channel={channel} className="size-6 rounded" />
      <span className="min-w-0 flex-1 truncate">
        <bdi>{albumLabel}</bdi>
      </span>
      {toSendCount > 0 && <ToSendCountMark count={toSendCount} />}
      <AlbumSize files={ownFiles} newCount={isToSend ? 0 : countSentFiles(ownFiles, sending)} />
    </FileListRow>
  );
}

/** Props of `AlbumSize`. */
interface AlbumSizeProps {
  files: readonly ListedFile[];
  /** How many of the files the last sending brought; 0 for none. */
  newCount: number;
}

/**
 * How many of an album's files are new (e.g. "2 new"), and how many it has, what they take, and how many
 * more are being downloaded, e.g. "3 files · 120 MB · 1 downloading" (nothing for an album whose first
 * file is still arriving).
 */
function AlbumSize({ files, newCount }: AlbumSizeProps) {
  const sizeText = describeListSize(files);
  return (
    <>
      {newCount > 0 && <NewFilesMark count={newCount} />}
      {sizeText !== "" && (
        <span className="shrink-0 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums">
          {sizeText}
        </span>
      )}
    </>
  );
}

/** Returns how many of the files the last sending copied. */
function countSentFiles(files: readonly ListedFile[], { sentKeys }: SendingOnRows): number {
  return files.filter((file) => sentKeys.has(getRowKey(file))).length;
}

/** Returns what fills a collapsed album's heading: the copying of the one of its files that is copied now. */
function readFilling(album: ListedAlbum, { copyingFile }: SendingOnRows): RowFilling | null {
  const isCopiedHere =
    copyingFile !== null && album.files.some((file) => getRowKey(file) === copyingFile.rowKey);
  return isCopiedHere ? { key: copyingFile.rowKey, fraction: copyingFile.copiedFraction } : null;
}

/** How many of the files to send will join an album, e.g. "+2". */
function ToSendCountMark({ count }: { count: number }) {
  return (
    <WithTooltip text={`${formatCount(count, "file")} to send`}>
      <span className="shrink-0 animate-in rounded-full bg-sky-300/15 px-2 py-0.5 text-xs text-sky-100 tabular-nums duration-standard fade-in">
        +{count}
      </span>
    </WithTooltip>
  );
}

/** Props of `CollapseButton`. */
interface CollapseButtonProps {
  /** The album's name as its heading shows it. */
  label: string;
  isCollapsed: boolean;
  onToggle: () => void;
}

/** The small arrow before an album's name that hides or shows its files; it turns as it does. */
function CollapseButton({ label, isCollapsed, onToggle }: CollapseButtonProps) {
  return (
    <button
      type="button"
      aria-label={`${isCollapsed ? "Show" : "Hide"} the files of ${label}`}
      aria-expanded={!isCollapsed}
      onClick={(event) => {
        // The row is a label: a click on it would tick the album's files too
        event.preventDefault();
        onToggle();
      }}
      className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
    >
      <ChevronRight
        className={cn("size-4 transition-transform duration-quick", !isCollapsed && "rotate-90")}
      />
    </button>
  );
}
