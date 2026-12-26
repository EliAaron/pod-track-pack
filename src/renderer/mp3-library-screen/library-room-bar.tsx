import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { WithTooltip } from "@/components/with-tooltip";
import { formatDayAndTime, formatSize, formatSizeProgress } from "@/format/formats";
import { useLastPresent } from "@/hooks/use-last-present";
import { useLibraryRoom, type LibraryRoom } from "@/mp3-library/library-room";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { planRoomAfterSending, type SizeToSend } from "@/mp3-library/room-after-sending";
import { leaveOutLeavingFiles, type ListedFiles } from "@/mp3-library-lists/listed-files";
import {
  forecastRoom,
  measureToSendFiles,
  type RoomAfterFiles,
  type RoomForecast,
  type ToSendSizes,
} from "./room-forecast";

/** Props of `LibraryRoomBar`. */
interface LibraryRoomBarProps {
  /** The To send list: what its files take, the ticked and the automatically sent ones among them. */
  filesToSend: ListedFiles;
}

/**
 * The MP3 library's room: a bar of what is used and what the files to send would add, and under it the
 * same in numbers: what is used and free, and the free space after sending (see `forecastRoom`). The free
 * space after sending all, the ticked, and the automatically sent files shows on hover. While the MP3
 * library isn't connected, its last known room shows dimmed, with when that was.
 */
export function LibraryRoomBar({ filesToSend }: LibraryRoomBarProps) {
  const room = useLibraryRoom();
  const sending = useMp3LibraryStatus((status) => status.sending);
  const marks = useMp3LibraryStatus((status) => status.sendWhenReady);
  if (room === null) {
    return null;
  }
  const sizes = measureToSendFiles(leaveOutLeavingFiles(filesToSend), {
    tickedKeys: filesToSend.ticks.tickedKeys,
    marks,
    copyingFile: sending?.currentFile ?? null,
  });
  const forecast = forecastRoom(room.freeBytes, sizes, sending);
  return (
    <WithTooltip text={describeFreeSpaces(room.freeBytes, sizes)}>
      <div className="mb-4 flex shrink-0 animate-in flex-col gap-1.5 text-xs text-muted-foreground tabular-nums duration-standard fade-in">
        <RoomBar room={room} forecast={forecast} isSending={sending !== null} />
        {/* One line always: the lists below stay where they are, whatever it says */}
        <div className="flex items-center justify-between gap-4 whitespace-nowrap">
          <span
            className={cn(
              "min-w-0 truncate transition-opacity",
              isRemembered(room) && "opacity-60",
            )}
          >
            {describeRoom(room)}
          </span>
          <RoomAfterNote after={forecast.after} />
        </div>
      </div>
    </WithTooltip>
  );
}

/** The least width of a part of the bar: a few files on a large drive still show. */
const LEAST_PART_WIDTH_PIXELS = 4;

/** Props of `RoomBar`. */
interface RoomBarProps {
  room: LibraryRoom;
  forecast: RoomForecast;
  isSending: boolean;
}

/**
 * The bar itself: gray for what is used, blue for the files that go next, a lighter blue for the others to
 * send, and red for what doesn't fit. During a sending the gray grows into the blue, whose end stays.
 */
function RoomBar({ room, forecast: { nextBytes, laterBytes, after }, isSending }: RoomBarProps) {
  const usedBytes = room.totalBytes - room.freeBytes;
  const missingBytes = after?.missingBytes ?? 0;
  // Files that don't fit make the whole longer, so their part shows too
  const wholeBytes = Math.max(1, room.totalBytes + missingBytes);
  const parts = [
    { name: "used", bytes: usedBytes, className: "bg-white/40" },
    { name: "next", bytes: nextBytes, className: "bg-sky-400" },
    { name: "later", bytes: laterBytes, className: "bg-sky-400/40" },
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
        "flex h-2 overflow-hidden rounded-full bg-white/10 transition-opacity duration-standard",
        isRemembered(room) && "opacity-50",
      )}
    >
      {parts.map(({ name, bytes, className }) => (
        <span
          key={name}
          className={cn("h-full transition-[width,min-width] duration-standard", className)}
          style={{
            width: `${(bytes / wholeBytes) * 100}%`,
            // What is still to be copied shrinks to nothing: a least width would hold its end back
            minWidth: bytes > 0 && !isSending ? LEAST_PART_WIDTH_PIXELS : 0,
          }}
        />
      ))}
    </span>
  );
}

/**
 * The free space after sending, or how much is missing for it. It fades in anew when it is about other
 * files, and out once there is nothing to send.
 */
function RoomAfterNote({ after }: { after: RoomAfterFiles | null }) {
  const shownAfter = useLastPresent(after);
  if (shownAfter === null) {
    return null;
  }
  const { label, missingBytes } = shownAfter;
  return (
    <span
      key={label}
      aria-hidden={after === null}
      className={cn(
        "flex animate-in items-center gap-1.5 transition-opacity duration-standard fade-in",
        after === null && "opacity-0",
      )}
    >
      {label}:
      <span className={cn("flex items-center gap-1.5", missingBytes > 0 && "text-amber-300")}>
        {missingBytes > 0 && <TriangleAlert className="size-3.5 shrink-0" />}
        {describeRoomAfter(shownAfter)}
      </span>
    </span>
  );
}

function isRemembered(room: LibraryRoom): boolean {
  return room.readAtMilliseconds !== null;
}

/** Writes a room, e.g. "Used 4.50 / 7.79 GB · 3.28 GB free", and when it was read where that isn't now. */
function describeRoom({ freeBytes, totalBytes, readAtMilliseconds }: LibraryRoom): string {
  const parts = [
    `Used ${formatSizeProgress(totalBytes - freeBytes, totalBytes)}`,
    `${formatSize(freeBytes)} free`,
    readAtMilliseconds !== null && `As of ${formatDayAndTime(readAtMilliseconds)}`,
  ];
  return parts.filter((part) => part !== false).join(" · ");
}

/** Writes the free space now and after sending each group of files, a line each. */
function describeFreeSpaces(freeBytes: number, { all, selected, automatic }: ToSendSizes): string {
  const describe = (label: string, size: SizeToSend | null) =>
    size !== null &&
    size.sizeBytes > 0 &&
    `${label}: ${describeRoomAfter({
      ...planRoomAfterSending(freeBytes, size.sizeBytes),
      isEstimated: size.isEstimated,
    })}`;
  const lines = [
    `${formatSize(freeBytes)} free`,
    describe("After sending all", all),
    describe("After sending selected", selected),
    describe("After sending automatic", automatic),
  ];
  return lines.filter((line) => line !== false).join("\n");
}

/** Writes the free space after sending, or how much is missing; "~" where sizes are only estimated. */
function describeRoomAfter({
  freeBytes,
  missingBytes,
  isEstimated,
}: Omit<RoomAfterFiles, "label">): string {
  const text =
    missingBytes > 0 ? `${formatSize(missingBytes)} over` : `${formatSize(freeBytes)} free`;
  return isEstimated ? `~${text}` : text;
}
