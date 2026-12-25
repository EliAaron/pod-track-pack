import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { Mp3LibraryStatus, WaitingFiles } from "@shared/mp3-library/mp3-library";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { WorkTimesNote } from "@/components/work-times-note";
import { formatCount, formatSize } from "@/format/formats";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { useMp3LibraryAction, type Mp3LibraryAction } from "./mp3-library-action";
import { useMissingRoomBytes } from "./library-room";
import { useMp3LibraryStatus } from "./mp3-library-status";
import { SendToMp3LibraryButton } from "./send-to-mp3-library-button";

/**
 * The MP3 library's half of the strip along the window's bottom: whether the MP3 library is connected
 * and its free space (a click shows the MP3 library screen), how many files wait for it, the Send to MP3
 * library button (or how far a sending or an organizing is), and why the last sending didn't send
 * everything, in the room that is left before them. It takes the strip's free width, with its parts at
 * the right end, and fades in once the MP3 library was looked for.
 */
export function Mp3LibraryStripPart() {
  const status = useMp3LibraryStatus();
  const action = useMp3LibraryAction();
  if (!status.isKnown) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-1 animate-in items-center gap-3 text-xs whitespace-nowrap text-muted-foreground duration-standard fade-in">
      {/* The free room: the reason comes and goes in it, cut off where it is longer, without moving the rest */}
      <span className="flex min-w-0 flex-1 justify-end">
        {status.sendingFailureReason && <FailureNote reason={status.sendingFailureReason} />}
      </span>
      <MissingRoomSign />
      <Mp3LibraryPresenceButton status={status} />
      <span className="hidden shrink-0 @4xl:inline">
        {describeWaitingFiles(status.waitingFiles)}
      </span>
      {/* The button and the MP3 library's work share a place; each fades in when it takes it */}
      <span
        key={action ? action.kind : "button"}
        className="flex min-w-36 shrink-0 animate-in items-center justify-end duration-standard fade-in"
      >
        {action ? (
          <Mp3LibraryActionNote action={action} />
        ) : (
          <SendToMp3LibraryButton label="Send to MP3 library" size="xs" />
        )}
      </span>
    </div>
  );
}

/** A warning sign while the files to send don't all fit in the MP3 library, with how much is missing on hover. */
function MissingRoomSign() {
  const missingBytes = useMissingRoomBytes();
  return missingBytes === 0 ? null : (
    <WithTooltip text={`Not enough free space: ${formatSize(missingBytes)} over`} side="top">
      <span className="shrink-0 animate-in text-amber-300 duration-standard fade-in">
        <TriangleAlert aria-label="Not enough free space" className="size-3.5" />
      </span>
    </WithTooltip>
  );
}

/** Writes how many files wait and how much they take, e.g. "3 files to send · 210 MB". */
function describeWaitingFiles({ count, sizeBytes }: WaitingFiles): string {
  return count === 0
    ? "No files to send"
    : `${formatCount(count, "file")} to send · ${formatSize(sizeBytes)}`;
}

/** How the MP3 library stands: no folder chosen for it yet, not connected, or connected. */
type Mp3LibraryPresence = "notChosen" | "disconnected" | "connected";

function findPresence(status: Mp3LibraryStatus): Mp3LibraryPresence {
  if (status.chosenPathBelowDrive === null) {
    return "notChosen";
  }
  return status.folderPath === null ? "disconnected" : "connected";
}

/** Writes the MP3 library's presence in a few words, with its free space while it is connected. */
function describePresence(presence: Mp3LibraryPresence, freeBytes: number | null): string {
  switch (presence) {
    case "notChosen":
      return "No MP3 library selected";
    case "disconnected":
      return "MP3 library not connected";
    case "connected":
      return freeBytes === null
        ? "MP3 library connected"
        : `MP3 library: ${formatSize(freeBytes)} free`;
  }
}

/**
 * A small light (lit while the MP3 library is connected) and a few words, which fade in when the MP3 library's
 * presence changes. A click shows the MP3 library screen.
 */
function Mp3LibraryPresenceButton({ status }: { status: Mp3LibraryStatus }) {
  const presence = findPresence(status);
  const isConnected = presence === "connected";
  return (
    <WithTooltip text="Show MP3 library" side="top">
      <button
        type="button"
        onClick={() => showMainWindowScreen("mp3Library")}
        className="flex shrink-0 items-center gap-1.5 transition-colors hover:text-foreground"
      >
        <span
          aria-hidden
          className={cn(
            "size-2 rounded-full transition-colors duration-standard",
            isConnected ? "bg-emerald-400" : "bg-white/20",
          )}
        />
        <span
          key={presence}
          className={cn("animate-in duration-standard fade-in", isConnected && "text-foreground")}
        >
          {describePresence(presence, status.freeBytes)}
        </span>
      </button>
    </WithTooltip>
  );
}

/**
 * How far the MP3 library's work is, a sending or an organizing: a thin bar that fills as it goes, which
 * file of how many it is at (the file's name on hover), and its time.
 */
function Mp3LibraryActionNote({ action }: { action: Mp3LibraryAction }) {
  const isSending = action.kind === "sending";
  return (
    <span className="flex items-center gap-2">
      <WithTooltip text={action.currentFileName || undefined} side="top">
        <span className="flex items-center gap-2 text-sky-200 tabular-nums">
          <ProgressBar
            fraction={action.doneFraction}
            label={isSending ? "Sending to MP3 library" : "Organizing MP3 library"}
            className="hidden w-16 @5xl:block"
          />
          {isSending ? "Sending" : "Organizing"} {action.currentFileNumber} / {action.totalCount}
        </span>
      </WithTooltip>
      <WorkTimesNote times={action.times} className="self-center" />
    </span>
  );
}

/** Why the last sending didn't send everything: a warning sign and the reason (in full on hover). */
function FailureNote({ reason }: { reason: string }) {
  return (
    <span
      role="alert"
      className="flex min-w-0 animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in"
    >
      <TriangleAlert className="size-3.5 shrink-0" />
      <WithTooltip text={reason} side="top" isShownOnlyWhenCutOff>
        <span className="truncate">{reason}</span>
      </WithTooltip>
    </span>
  );
}
