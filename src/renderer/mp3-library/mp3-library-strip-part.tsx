import { TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import { WithTooltip } from "@/components/with-tooltip";
import { formatSize } from "@/format/formats";
import { ConnectionLight } from "./connection-light";
import { describeMissingRoom, describeWaitingFiles } from "./library-descriptions";
import { useMissingRoomBytes } from "./library-room";
import { MissingRoomSign } from "./missing-room-sign";
import { useMp3LibraryOwnAction, useMp3LibraryTransfer } from "./mp3-library-action";
import { Mp3LibraryActionNote } from "./mp3-library-action-note";
import { Mp3LibraryIdContext } from "./mp3-library-id";
import {
  useDestinationMp3Libraries,
  useMp3Libraries,
  useMp3LibraryStatus,
} from "./mp3-library-status";
import { Mp3LibraryStripEntry } from "./mp3-library-strip-entry";
import { SendToAllMp3LibrariesButton } from "./send-to-all-mp3-libraries-button";
import { SendToMp3LibraryButton } from "./send-to-mp3-library-button";
import { showMp3LibraryPage } from "./shown-mp3-library";

/**
 * The MP3 libraries' half of the strip along the window's bottom: how the only library that files can be
 * sent to stands, or each of several, and the button that sends to it, or to all. It takes the strip's free
 * width, with its parts at the right end, and fades in once the libraries were looked for.
 */
export function Mp3LibraryStripPart() {
  const transferFailureReasons = listTransferFailures(useMp3Libraries());
  const libraries = useDestinationMp3Libraries();
  const [firstLibrary] = libraries;
  if (firstLibrary === undefined || !libraries.some((library) => library.isKnown)) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-1 animate-in items-center gap-3 text-xs whitespace-nowrap text-muted-foreground duration-standard fade-in">
      {libraries.length === 1 ? (
        <Mp3LibraryIdContext value={firstLibrary.id}>
          <OnlyLibraryParts transferFailureReasons={transferFailureReasons} />
        </Mp3LibraryIdContext>
      ) : (
        <SeveralLibrariesParts
          libraries={libraries}
          transferFailureReasons={transferFailureReasons}
        />
      )}
    </div>
  );
}

/** Props of `OnlyLibraryParts`. */
interface OnlyLibraryPartsProps {
  /** What the last copyings between MP3 libraries couldn't do. */
  transferFailureReasons: readonly string[];
}

/**
 * The only MP3 library that files can be sent to: whether it is connected and its free space (a click shows
 * its page), how many files wait for it, the button that sends them (or how far the work with its files is),
 * and what the last sending and copying couldn't do, in the room that is left before them.
 */
function OnlyLibraryParts({ transferFailureReasons }: OnlyLibraryPartsProps) {
  const status = useMp3LibraryStatus();
  const ownAction = useMp3LibraryOwnAction(status.id);
  const transfer = useMp3LibraryTransfer(status.id);
  const action = ownAction ?? transfer;
  const missingBytes = useMissingRoomBytes();
  const { sendingFailureReason } = status;
  return (
    <>
      <FailureNotePlace
        reasons={
          sendingFailureReason === null
            ? transferFailureReasons
            : [sendingFailureReason, ...transferFailureReasons]
        }
      />
      {missingBytes > 0 && (
        <WithTooltip text={describeMissingRoom(missingBytes)} side="top">
          <span className="shrink-0">
            <MissingRoomSign />
          </span>
        </WithTooltip>
      )}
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
          <SendToMp3LibraryButton label={`Send to ${isolateDirection(status.name)}`} size="xs" />
        )}
      </span>
    </>
  );
}

/** Props of `SeveralLibrariesParts`. */
interface SeveralLibrariesPartsProps extends OnlyLibraryPartsProps {
  libraries: readonly Mp3LibraryStatus[];
}

/**
 * Several MP3 libraries, each with how it stands (see `Mp3LibraryStripEntry`), the button that sends to all
 * of them, and, in the room that is left before them, what their last sendings and the last copyings between
 * libraries couldn't do.
 */
function SeveralLibrariesParts({ libraries, transferFailureReasons }: SeveralLibrariesPartsProps) {
  const sendingFailures = libraries.flatMap(({ name, sendingFailureReason }) =>
    sendingFailureReason === null ? [] : `${isolateDirection(name)}: ${sendingFailureReason}`,
  );
  return (
    <>
      <FailureNotePlace reasons={[...sendingFailures, ...transferFailureReasons]} />
      <span className="flex shrink-0 items-center gap-5">
        {libraries.map(({ id }) => (
          <Mp3LibraryIdContext key={id} value={id}>
            <Mp3LibraryStripEntry />
          </Mp3LibraryIdContext>
        ))}
      </span>
      <SendToAllMp3LibrariesButton />
    </>
  );
}

/**
 * Returns what the last copyings between the libraries couldn't do, each once: as long as both libraries of
 * a copying still have it (one that was connected anew hasn't).
 */
function listTransferFailures(libraries: readonly Mp3LibraryStatus[]): string[] {
  const reasons = libraries.flatMap(({ transferFailureReason }) => transferFailureReason ?? []);
  return [...new Set(reasons.filter((reason, index) => reasons.indexOf(reason) !== index))];
}

/** Writes how the only MP3 library stands in a few words, with its free space while it is connected. */
function describeOnlyLibrary(status: Mp3LibraryStatus): string {
  const name = isolateDirection(status.name);
  switch (status.presence) {
    case "notChosen":
      return "No MP3 library selected";
    case "disconnected":
      return status.absenceReason === null
        ? `${name} not connected`
        : `${name}: ${status.absenceReason}`;
    case "connected":
      return status.freeBytes === null
        ? `${name} connected`
        : `${name}: ${formatSize(status.freeBytes)} free`;
  }
}

/**
 * A small light (lit while the MP3 library is connected) and a few words, which fade in when the MP3 library's
 * presence changes. A click shows its page.
 */
function Mp3LibraryPresenceButton({ status }: { status: Mp3LibraryStatus }) {
  const { presence } = status;
  const isConnected = presence === "connected";
  return (
    <WithTooltip text="Show MP3 library" side="top">
      <button
        type="button"
        onClick={() => showMp3LibraryPage(status.id)}
        className="flex shrink-0 items-center gap-1.5 transition-colors hover:text-foreground"
      >
        <ConnectionLight />
        <span
          key={presence}
          className={cn("animate-in duration-standard fade-in", isConnected && "text-foreground")}
        >
          {describeOnlyLibrary(status)}
        </span>
      </button>
    </WithTooltip>
  );
}

/**
 * The free room before the other parts, with what went wrong last (nothing where nothing did): it comes and
 * goes there, cut off where it is longer (in full on hover), without moving the rest.
 */
function FailureNotePlace({ reasons }: { reasons: readonly string[] }) {
  const text = reasons.join(" · ");
  return (
    <span className="flex min-w-0 flex-1 justify-end">
      {text !== "" && (
        <span
          role="alert"
          className="flex min-w-0 animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in"
        >
          <TriangleAlert className="size-3.5 shrink-0" />
          <WithTooltip text={text} side="top" isShownOnlyWhenCutOff>
            <span className="truncate">{text}</span>
          </WithTooltip>
        </span>
      )}
    </span>
  );
}
