import type { ReactNode } from "react";
import { ChevronRight, FolderInput } from "lucide-react";
import { cn } from "cn";
import type { Channel } from "@shared/channels/channel";
import type { PlayerAlbum, PlayerFile } from "@shared/player/player";
import { ChannelPicture } from "@/channels/channel-picture";
import { LIST_ENTRY_ID_ATTRIBUTE } from "@/components/glide-into-place";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { Checkbox } from "@/components/ui/checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { formatCount, formatSize } from "@/format/formats";
import { isolateDirection } from "@/format/text-direction";
import { getAlbumEntryId, getFileEntryId, isAlbumLeaving } from "./player-list-entries";

/** What the heading says above the files that lie directly in the player's folder, in no album. */
const LOOSE_FILES_LABEL = "Not in an album";

/** Props of `PlayerAlbumRows`. */
interface PlayerAlbumRowsProps {
  album: PlayerAlbum;
  /** The ticked files' paths below the player's folder. */
  tickedPaths: ReadonlySet<string>;
  /** The files whose rows fade out, about to be deleted. */
  leavingPaths: ReadonlySet<string>;
  /** Called to tick or untick files (one file, or all of the album). */
  onFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
  /** The channel whose album it is; undefined for an album of no channel. */
  channel: Channel | undefined;
  /** True while its files are hidden. */
  isCollapsed: boolean;
  /** Called to hide or show its files. */
  onCollapsedToggle: () => void;
}

/**
 * An album's rows in the Player screen's list: its heading (a button that hides or shows its files, its
 * channel's picture, name, how many files, what they take, and a tick box for all of them), then one row
 * per file while it is open.
 */
export function PlayerAlbumRows({
  album,
  tickedPaths,
  leavingPaths,
  onFilesTicked,
  channel,
  isCollapsed,
  onCollapsedToggle,
}: PlayerAlbumRowsProps) {
  const filePaths = album.files.map((file) => file.relativePath);
  const tickedCount = filePaths.filter((relativePath) => tickedPaths.has(relativePath)).length;
  return (
    <>
      <AlbumHeadingRow
        album={album}
        tickedCount={tickedCount}
        isLeaving={isAlbumLeaving(album, leavingPaths)}
        onTickedChange={(isTicked) => onFilesTicked(filePaths, isTicked)}
        channel={channel}
        isCollapsed={isCollapsed}
        onCollapsedToggle={onCollapsedToggle}
      />
      {!isCollapsed &&
        album.files.map((file) => (
          <FileRow
            key={file.relativePath}
            file={file}
            isTicked={tickedPaths.has(file.relativePath)}
            isLeaving={leavingPaths.has(file.relativePath)}
            onTickedChange={(isTicked) => onFilesTicked([file.relativePath], isTicked)}
          />
        ))}
    </>
  );
}

/** Props of `AlbumHeadingRow`. */
interface AlbumHeadingRowProps {
  album: PlayerAlbum;
  /** How many of the album's files are ticked. */
  tickedCount: number;
  isLeaving: boolean;
  /** Called to tick or untick all the album's files. */
  onTickedChange: (isTicked: boolean) => void;
  channel: Channel | undefined;
  isCollapsed: boolean;
  onCollapsedToggle: () => void;
}

/**
 * An album's heading: the button that hides or shows its files, a tick box for all of them (half-ticked
 * while only some are), its channel's picture, its name, and how many files it has and what they take.
 */
function AlbumHeadingRow({
  album,
  tickedCount,
  isLeaving,
  onTickedChange,
  channel,
  isCollapsed,
  onCollapsedToggle,
}: AlbumHeadingRowProps) {
  const sizeBytes = album.files.reduce((sum, file) => sum + file.sizeBytes, 0);
  const albumLabel = album.name === "" ? LOOSE_FILES_LABEL : album.name;
  return (
    <ListRow
      entryId={getAlbumEntryId(album)}
      isLeaving={isLeaving}
      className="bg-white/5 pl-1 font-medium hover:bg-white/10"
    >
      <CollapseButton
        albumLabel={albumLabel}
        isCollapsed={isCollapsed}
        onToggle={onCollapsedToggle}
      />
      <TickAllCheckbox
        label={`All files: ${albumLabel}`}
        showsLabel={false}
        tickedCount={tickedCount}
        totalCount={album.files.length}
        onChange={onTickedChange}
      />
      <ChannelPicture channel={channel} className="size-6 rounded" />
      <span className="min-w-0 flex-1 truncate">
        <bdi>{albumLabel}</bdi>
      </span>
      <span className="shrink-0 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums">
        {formatCount(album.files.length, "file")} · {formatSize(sizeBytes)}
      </span>
    </ListRow>
  );
}

/** Props of `CollapseButton`. */
interface CollapseButtonProps {
  albumLabel: string;
  isCollapsed: boolean;
  onToggle: () => void;
}

/** The small arrow before an album's name that hides or shows its files; it turns as it does. */
function CollapseButton({ albumLabel, isCollapsed, onToggle }: CollapseButtonProps) {
  return (
    <button
      type="button"
      aria-label={`${isCollapsed ? "Show" : "Hide"} the files of ${albumLabel}`}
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

/** Props of `FileRow`. */
interface FileRowProps {
  file: PlayerFile;
  isTicked: boolean;
  isLeaving: boolean;
  onTickedChange: (isTicked: boolean) => void;
}

/**
 * One file: its tick box, its name (in full on hover when cut off), a mark when it lies outside its
 * album's folder, and its size.
 */
function FileRow({ file, isTicked, isLeaving, onTickedChange }: FileRowProps) {
  return (
    <ListRow entryId={getFileEntryId(file)} isLeaving={isLeaving} className="pl-16">
      <Checkbox
        checked={isTicked}
        onCheckedChange={(checkedState) => onTickedChange(checkedState === true)}
      />
      <WithTooltip text={file.name} isShownOnlyWhenCutOff>
        {/* Left to right also with a Hebrew title in it: the name starts with its date and ends with ".mp3" */}
        <span dir="ltr" className="min-w-0 flex-1 truncate">
          {file.name}
        </span>
      </WithTooltip>
      {file.isMisplaced && <MisplacedMark folderPath={file.relativePath} />}
      <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {formatSize(file.sizeBytes)}
      </span>
    </ListRow>
  );
}

/** Props of `MisplacedMark`. */
interface MisplacedMarkProps {
  /** Where the file lies now, below the player's folder. */
  folderPath: string;
}

/** A quiet mark on a file outside its album's folder; its tooltip says where it lies. */
function MisplacedMark({ folderPath }: MisplacedMarkProps) {
  return (
    <WithTooltip
      text={`Not in its album's folder: ${isolateDirection(folderPath)}\nOrganize moves it there.`}
    >
      <span className="shrink-0 text-amber-300/80">
        <FolderInput className="size-4" />
      </span>
    </WithTooltip>
  );
}

/** Props of `ListRow`. */
interface ListRowProps {
  /** The row's id among the list's rows (see `PlayerListEntry`). */
  entryId: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
  /** Extra classes for the row's content, e.g. a heading's look. */
  className?: string;
  children: ReactNode;
}

/**
 * One row of the list: a tick box and what it ticks, so a click anywhere on the row ticks. The row fades
 * in when it appears, and out while it is about to leave.
 */
function ListRow({ entryId, isLeaving, className, children }: ListRowProps) {
  return (
    <div
      {...{ [LIST_ENTRY_ID_ATTRIBUTE]: entryId }}
      className={cn(
        "animate-in border-t border-white/5 transition-opacity duration-standard fade-in first:border-t-0",
        isLeaving && "pointer-events-none opacity-0",
      )}
    >
      <label
        className={cn(
          "flex cursor-pointer items-center gap-3 px-3 py-1.5 transition-colors select-none hover:bg-white/5",
          className,
        )}
      >
        {children}
      </label>
    </div>
  );
}
