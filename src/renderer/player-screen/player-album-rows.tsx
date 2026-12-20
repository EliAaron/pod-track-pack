import type { ReactNode } from "react";
import { cn } from "cn";
import type { PlayerAlbum, PlayerFile } from "@shared/player/player";
import { LIST_ENTRY_ID_ATTRIBUTE } from "@/components/glide-into-place";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { Checkbox } from "@/components/ui/checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { formatCount, formatSize } from "@/format/formats";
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
}

/**
 * An album's rows in the Player screen's list: its heading (name, how many files, what they take, and a
 * tick box for all of them), then one row per file.
 */
export function PlayerAlbumRows({
  album,
  tickedPaths,
  leavingPaths,
  onFilesTicked,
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
      />
      {album.files.map((file) => (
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
}

/**
 * An album's heading: a tick box for all its files (half-ticked while only some are), its name, and how
 * many files it has and what they take together.
 */
function AlbumHeadingRow({ album, tickedCount, isLeaving, onTickedChange }: AlbumHeadingRowProps) {
  const sizeBytes = album.files.reduce((sum, file) => sum + file.sizeBytes, 0);
  const albumLabel = album.name === "" ? LOOSE_FILES_LABEL : album.name;
  return (
    <ListRow
      entryId={getAlbumEntryId(album)}
      isLeaving={isLeaving}
      className="bg-white/5 font-medium hover:bg-white/10"
    >
      <TickAllCheckbox
        label={`All files: ${albumLabel}`}
        showsLabel={false}
        tickedCount={tickedCount}
        totalCount={album.files.length}
        onChange={onTickedChange}
      />
      <span className="min-w-0 flex-1 truncate">
        <bdi>{albumLabel}</bdi>
      </span>
      <span className="shrink-0 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums">
        {formatCount(album.files.length, "file")} · {formatSize(sizeBytes)}
      </span>
    </ListRow>
  );
}

/** Props of `FileRow`. */
interface FileRowProps {
  file: PlayerFile;
  isTicked: boolean;
  isLeaving: boolean;
  onTickedChange: (isTicked: boolean) => void;
}

/** One file: its tick box, its name (in full on hover when cut off), and its size. */
function FileRow({ file, isTicked, isLeaving, onTickedChange }: FileRowProps) {
  return (
    <ListRow entryId={getFileEntryId(file)} isLeaving={isLeaving} className="pl-9">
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
      <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {formatSize(file.sizeBytes)}
      </span>
    </ListRow>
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
