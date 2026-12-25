import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { WithTooltip } from "@/components/with-tooltip";
import { formatDayAndTime, formatSize, formatSizeProgress } from "@/format/formats";
import { useLibraryRoom, useSizesToSend, type LibraryRoom } from "@/mp3-library/library-room";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import {
  measureFilesToSend,
  planRoomAfterSending,
  type RoomAfterSending,
  type SizeToSend,
} from "@/mp3-library/room-after-sending";
import type { ListedFile } from "./listed-file";

/** Props of `LibraryRoomBar`. */
interface LibraryRoomBarProps {
  /** The ticked files to send: the bar shows the room after sending them, or after all when there are none. */
  tickedFiles: readonly ListedFile[];
}

/**
 * The MP3 library's room: a bar of what is used and what the files to send would add (red as far as it
 * doesn't fit), and the same in numbers. The room after sending all, the ticked, and the automatically
 * sent files shows on hover. While the MP3 library isn't connected, its last known room shows dimmed,
 * with when that was.
 */
export function LibraryRoomBar({ tickedFiles }: LibraryRoomBarProps) {
  const room = useLibraryRoom();
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);
  const { all, sentAutomatically } = useSizesToSend();
  if (room === null) {
    return null;
  }
  const selected = tickedFiles.length > 0 ? measureFilesToSend(tickedFiles, null) : null;
  // A sending copies its own files, whatever is ticked meanwhile
  const shownSize = (isSending ? null : selected) ?? all;
  const roomAfter = planRoomAfterSending(room, shownSize.sizeBytes);
  return (
    <WithTooltip text={describeAllSizes(room, { all, selected, sentAutomatically })}>
      <div className="mb-4 flex shrink-0 animate-in flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground tabular-nums duration-standard fade-in">
        <RoomBar room={room} roomAfter={roomAfter} />
        <span className={cn("transition-opacity", isRemembered(room) && "opacity-60")}>
          Used {formatSizeProgress(roomAfter.usedBytes, room.totalBytes)}
          {shownSize.sizeBytes > 0 &&
            ` · After sending: ${formatEstimate(roomAfter.usedAfterBytes, shownSize)}`}
        </span>
        {roomAfter.missingBytes > 0 && !isSending && (
          <span className="flex animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in">
            <TriangleAlert className="size-3.5 shrink-0" />
            {formatEstimate(roomAfter.missingBytes, shownSize)} over
          </span>
        )}
        {room.readAtMilliseconds !== null && (
          <span className="opacity-60">As of {formatDayAndTime(room.readAtMilliseconds)}</span>
        )}
      </div>
    </WithTooltip>
  );
}

/** The least width of a part of the bar: a few files on a large drive still show. */
const LEAST_PART_WIDTH_PIXELS = 4;

/** Props of `RoomBar`. */
interface RoomBarProps {
  room: LibraryRoom;
  roomAfter: RoomAfterSending;
}

/** The bar itself: gray for what is used, blue for what would be added, red for what doesn't fit. */
function RoomBar({ room, roomAfter }: RoomBarProps) {
  const { usedBytes, usedAfterBytes, missingBytes } = roomAfter;
  // Files that don't fit make the whole longer, so their part shows too
  const wholeBytes = Math.max(room.totalBytes, usedAfterBytes, 1);
  const parts = [
    { name: "used", bytes: usedBytes, className: "bg-white/40" },
    {
      name: "added",
      bytes: usedAfterBytes - usedBytes - missingBytes,
      className: "bg-sky-400",
    },
    { name: "missing", bytes: missingBytes, className: "bg-red-400" },
  ];
  return (
    <span
      role="meter"
      aria-label="MP3 library space"
      aria-valuemin={0}
      aria-valuemax={room.totalBytes}
      aria-valuenow={usedBytes}
      className={cn(
        "flex h-2 min-w-40 flex-1 overflow-hidden rounded-full bg-white/10 transition-opacity duration-standard",
        isRemembered(room) && "opacity-50",
      )}
    >
      {parts.map(({ name, bytes, className }) => (
        <span
          key={name}
          className={cn("h-full transition-[width,min-width] duration-standard", className)}
          style={{
            width: `${(bytes / wholeBytes) * 100}%`,
            minWidth: bytes > 0 ? LEAST_PART_WIDTH_PIXELS : 0,
          }}
        />
      ))}
    </span>
  );
}

function isRemembered(room: LibraryRoom): boolean {
  return room.readAtMilliseconds !== null;
}

/** The sizes the tooltip tells the room after sending of; null for none ticked. */
interface ShownSizes {
  all: SizeToSend;
  selected: SizeToSend | null;
  sentAutomatically: SizeToSend;
}

/** Writes the free room, and what would be used after sending each group of files, a line each. */
function describeAllSizes(
  room: LibraryRoom,
  { all, selected, sentAutomatically }: ShownSizes,
): string {
  const describe = (label: string, size: SizeToSend) => {
    const { usedAfterBytes, missingBytes } = planRoomAfterSending(room, size.sizeBytes);
    const leftBytes = room.totalBytes - usedAfterBytes;
    const restText =
      missingBytes > 0 ? `${formatSize(missingBytes)} over` : `${formatSize(leftBytes)} free`;
    return `${label}: ${formatEstimate(usedAfterBytes, size)} (${restText})`;
  };
  const freeText = `${formatSize(room.freeBytes)} free`;
  if (all.sizeBytes === 0) {
    return freeText;
  }
  return [
    freeText,
    "After sending:",
    describe("All", all),
    ...(selected ? [describe("Selected", selected)] : []),
    describe("Send automatically", sentAutomatically),
  ].join("\n");
}

/** Writes a size, with "~" where downloads whose sizes are only estimated are in it. */
function formatEstimate(sizeBytes: number, { isEstimated }: SizeToSend): string {
  return `${isEstimated ? "~" : ""}${formatSize(sizeBytes)}`;
}
