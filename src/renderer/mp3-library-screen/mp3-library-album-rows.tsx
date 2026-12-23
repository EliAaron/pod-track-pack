import { ChevronRight, Send } from "lucide-react";
import { cn } from "cn";
import type { Channel } from "@shared/channels/channel";
import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { ChannelPicture } from "@/channels/channel-picture";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { Checkbox } from "@/components/ui/checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { formatCount, formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import { FileListRow } from "./file-list-row";
import {
  areAllFilesLeaving,
  getAlbumEntryId,
  getFileEntryId,
  type FileSectionId,
} from "./mp3-library-list-entries";
import { PlannedChangesMark } from "./planned-changes-mark";

/** What the heading says above the files that lie directly in the MP3 library's folder, in no album. */
const LOOSE_FILES_LABEL = "No album";

/** Props of `Mp3LibraryAlbumRows`. */
interface Mp3LibraryAlbumRowsProps {
  /** The section of the list the album shows in. */
  sectionId: FileSectionId;
  album: Mp3LibraryAlbum;
  /** The ticked files' paths. */
  tickedPaths: ReadonlySet<string>;
  /** The files whose rows fade out, about to leave the list. */
  leavingPaths: ReadonlySet<string>;
  /** Called to tick or untick files (one file, or all of the album). */
  onFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
  /** The channel whose album it is; undefined for an album of no channel. */
  channel: Channel | undefined;
  /** How many of the files to send will join the album; 0 for none. */
  arrivingCount: number;
  /** True while its files are hidden. */
  isCollapsed: boolean;
  /** Called to hide or show its files. */
  onCollapsedToggle: () => void;
}

/**
 * An album's rows in the MP3 library screen's list: its heading (a button that hides or shows its files, its
 * channel's picture, name, how many files, what they take, and a tick box for all of them), then one row
 * per file while it is open.
 */
export function Mp3LibraryAlbumRows({
  sectionId,
  album,
  tickedPaths,
  leavingPaths,
  onFilesTicked,
  channel,
  arrivingCount,
  isCollapsed,
  onCollapsedToggle,
}: Mp3LibraryAlbumRowsProps) {
  const filePaths = album.files.map((file) => file.relativePath);
  const tickedCount = filePaths.filter((relativePath) => tickedPaths.has(relativePath)).length;
  return (
    <>
      <AlbumHeadingRow
        entryId={getAlbumEntryId(sectionId, album)}
        album={album}
        tickedCount={tickedCount}
        isLeaving={areAllFilesLeaving([album], leavingPaths)}
        onTickedChange={(isTicked) => onFilesTicked(filePaths, isTicked)}
        channel={channel}
        arrivingCount={arrivingCount}
        isCollapsed={isCollapsed}
        onCollapsedToggle={onCollapsedToggle}
      />
      {!isCollapsed &&
        album.files.map((file) => (
          <FileRow
            key={file.relativePath}
            entryId={getFileEntryId(sectionId, file)}
            file={file}
            isToSend={sectionId === "toSend"}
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
  entryId: string;
  album: Mp3LibraryAlbum;
  /** How many of the album's files are ticked. */
  tickedCount: number;
  isLeaving: boolean;
  /** Called to tick or untick all the album's files. */
  onTickedChange: (isTicked: boolean) => void;
  channel: Channel | undefined;
  arrivingCount: number;
  isCollapsed: boolean;
  onCollapsedToggle: () => void;
}

/**
 * An album's heading: the button that hides or shows its files, a tick box for all of them (half-ticked
 * while only some are), its channel's picture, its name, how many files will join it (e.g. "+2"), and how
 * many it has and what they take.
 */
function AlbumHeadingRow({
  entryId,
  album,
  tickedCount,
  isLeaving,
  onTickedChange,
  channel,
  arrivingCount,
  isCollapsed,
  onCollapsedToggle,
}: AlbumHeadingRowProps) {
  const albumLabel = album.name === "" ? LOOSE_FILES_LABEL : album.name;
  return (
    <FileListRow
      entryId={entryId}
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
      {arrivingCount > 0 && <ArrivingCountMark count={arrivingCount} />}
      <span className="shrink-0 text-xs font-normal whitespace-nowrap text-muted-foreground tabular-nums">
        {formatCount(album.files.length, "file")} · {formatSize(sumSizes(album.files))}
      </span>
    </FileListRow>
  );
}

/** How many of the files to send will join an album, e.g. "+2". */
function ArrivingCountMark({ count }: { count: number }) {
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
  entryId: string;
  file: Mp3LibraryFile;
  /** True for a file that isn't in the MP3 library yet: a small blue mark says so. */
  isToSend: boolean;
  isTicked: boolean;
  isLeaving: boolean;
  onTickedChange: (isTicked: boolean) => void;
}

/**
 * One file: its tick box, its name (in full on hover when cut off), a mark when Organize would change it,
 * and its size.
 */
function FileRow({ entryId, file, isToSend, isTicked, isLeaving, onTickedChange }: FileRowProps) {
  return (
    <FileListRow entryId={entryId} isLeaving={isLeaving} className="pl-16">
      <Checkbox
        checked={isTicked}
        onCheckedChange={(checkedState) => onTickedChange(checkedState === true)}
      />
      {isToSend && <Send aria-hidden className="size-3.5 shrink-0 text-sky-300" />}
      <WithTooltip text={file.name} isShownOnlyWhenCutOff>
        {/* Left to right also with a Hebrew title in it: the name starts with its date and ends with ".mp3" */}
        <span dir="ltr" className="min-w-0 flex-1 truncate">
          {file.name}
        </span>
      </WithTooltip>
      {file.plannedChanges && <PlannedChangesMark file={file} changes={file.plannedChanges} />}
      <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {formatSize(file.sizeBytes)}
      </span>
    </FileListRow>
  );
}
