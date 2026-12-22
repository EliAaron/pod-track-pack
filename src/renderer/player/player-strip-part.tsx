import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { PlayerStatus, WaitingFiles } from "@shared/player/player";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { formatCount, formatSize } from "@/format/formats";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { usePlayerAction, type PlayerAction } from "./player-action";
import { usePlayerStatus } from "./player-status";
import { SendToPlayerButton } from "./send-to-player-button";

/**
 * The player's half of the strip along the window's bottom: whether the player is plugged in and its free
 * space (a click shows the Player screen), how many files wait for it, the Send to player button (or how
 * far a sending or an organizing is), and why the last sending didn't send everything. It fades in once
 * the player was looked for.
 */
export function PlayerStripPart() {
  const status = usePlayerStatus();
  const action = usePlayerAction();
  if (!status.isKnown) {
    return null;
  }
  return (
    <div className="flex min-w-0 animate-in items-center gap-3 text-xs whitespace-nowrap text-muted-foreground duration-standard fade-in">
      {/* First, so that it comes and goes at the part's free end without moving the rest */}
      {status.sendingFailureReason && <FailureNote reason={status.sendingFailureReason} />}
      <PlayerPresenceButton status={status} />
      <span className="shrink-0">{describeWaitingFiles(status.waitingFiles)}</span>
      {/* The button and the player's work share a place; each fades in when it takes it */}
      <span
        key={action ? action.kind : "button"}
        className="flex min-w-36 shrink-0 animate-in items-center justify-end duration-standard fade-in"
      >
        {action ? <PlayerActionNote action={action} /> : <SendToPlayerButton size="xs" />}
      </span>
    </div>
  );
}

/** Writes how many files wait and how much they take, e.g. "3 files wait (210 MB)". */
function describeWaitingFiles({ count, sizeBytes }: WaitingFiles): string {
  if (count === 0) {
    return "No files wait";
  }
  return `${formatCount(count, "file")} ${count === 1 ? "waits" : "wait"} (${formatSize(sizeBytes)})`;
}

/** How the player stands: no folder chosen for it yet, not plugged in, or plugged in. */
type PlayerPresence = "notChosen" | "unplugged" | "pluggedIn";

function findPresence(status: PlayerStatus): PlayerPresence {
  if (status.chosenPathBelowDrive === null) {
    return "notChosen";
  }
  return status.folderPath === null ? "unplugged" : "pluggedIn";
}

/** Writes the player's presence in a few words, with its free space while it is plugged in. */
function describePresence(presence: PlayerPresence, freeBytes: number | null): string {
  switch (presence) {
    case "notChosen":
      return "No player chosen";
    case "unplugged":
      return "Player not plugged in";
    case "pluggedIn":
      return freeBytes === null ? "Player plugged in" : `Player: ${formatSize(freeBytes)} free`;
  }
}

/**
 * A small light (lit while the player is plugged in) and a few words, which fade in when the player's
 * presence changes. A click shows the Player screen.
 */
function PlayerPresenceButton({ status }: { status: PlayerStatus }) {
  const presence = findPresence(status);
  const isPluggedIn = presence === "pluggedIn";
  return (
    <WithTooltip text="Show the player" side="top">
      <button
        type="button"
        onClick={() => showMainWindowScreen("player")}
        className="flex shrink-0 items-center gap-1.5 transition-colors hover:text-foreground"
      >
        <span
          aria-hidden
          className={cn(
            "size-2 rounded-full transition-colors duration-standard",
            isPluggedIn ? "bg-emerald-400" : "bg-white/20",
          )}
        />
        <span
          key={presence}
          className={cn("animate-in duration-standard fade-in", isPluggedIn && "text-foreground")}
        >
          {describePresence(presence, status.freeBytes)}
        </span>
      </button>
    </WithTooltip>
  );
}

/**
 * How far the player's work is, a sending or an organizing: a thin bar that fills as it goes, and which
 * file of how many it is at (the file's name on hover).
 */
function PlayerActionNote({ action }: { action: PlayerAction }) {
  const isSending = action.kind === "sending";
  return (
    <WithTooltip text={action.currentFileName || undefined} side="top">
      <span className="flex items-center gap-2 text-sky-200 tabular-nums">
        <ProgressBar
          fraction={action.doneFraction}
          label={isSending ? "Sending to the player" : "Organizing the player's files"}
          className="w-16"
        />
        {isSending ? "Sending" : "Organizing"} {action.currentFileNumber} of {action.totalCount}
      </span>
    </WithTooltip>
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
