import type { ReactNode } from "react";
import { Headphones, Music, RotateCw, TriangleAlert, Unplug } from "lucide-react";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import { EmptyNote } from "@/components/empty-note";
import { Button } from "@/components/ui/button";
import { AbsenceRemedyButton } from "@/mp3-library/absence-remedy-button";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import type { OptionIcon } from "@/settings/setting-options";

/** What is said in place of the MP3 library's files while there are none to show. */
interface PlaceNoteText {
  icon: OptionIcon;
  title: string;
  /** What to do about it, or what else there is to say. */
  explanation: string;
}

/**
 * Returns what is said for a library that has no files to show, by how it stands.
 *
 * @param isWhole False when it couldn't all be read: it may have files all the same.
 */
function writePlaceNote(
  { name, presence, absenceReason, abilities }: Mp3LibraryStatus,
  isWhole: boolean,
): PlaceNoteText {
  const libraryName = isolateDirection(name);
  switch (presence) {
    case "notChosen":
      return {
        icon: Headphones,
        title: "No MP3 library selected",
        explanation:
          "Choose the folder to send MP3 files to: on an MP3 player, a memory card, or this PC.",
      };
    case "disconnected":
      return {
        icon: Unplug,
        title: `${libraryName} not connected`,
        explanation:
          absenceReason === null
            ? "Its files appear here once it is connected. If it isn't found, choose its folder again."
            : `${absenceReason}.`,
      };
    case "connected":
      return isWhole
        ? {
            icon: Music,
            title: `${libraryName} is empty`,
            explanation: abilities.isReadOnly
              ? "MP3 files its owner adds appear here, by album."
              : "Files you send appear here, by album.",
          }
        : {
            icon: TriangleAlert,
            title: `${libraryName} couldn't be read`,
            explanation: "Its files can't be shown now.",
          };
  }
}

/** Props of `LibraryPlaceNote`. */
interface LibraryPlaceNoteProps {
  /** True once the MP3 library was read, while it is connected. */
  isRead: boolean;
  /** False when a part of it couldn't be read. */
  isWhole: boolean;
  /** Reads it again. */
  onReadAgain: () => void;
  /** True under the files to send: the note is then one line in a box; otherwise it fills the page. */
  isCompact: boolean;
}

/**
 * Stands in the place of the MP3 library's files while there are none to show: no folder was chosen for it,
 * it isn't connected, it is being read, it couldn't be read, or it is empty. Where the user can do something
 * about that, a button does it.
 */
export function LibraryPlaceNote({
  isRead,
  isWhole,
  onReadAgain,
  isCompact,
}: LibraryPlaceNoteProps) {
  const status = useMp3LibraryStatus();
  const isConnected = status.presence === "connected";
  if (isConnected && !isRead) {
    return <ReadingNote />;
  }
  const NoteLayout = isCompact ? OneLineNote : FullPageNote;
  return (
    <NoteLayout text={writePlaceNote(status, isWhole)}>
      {isConnected ? (
        !isWhole && <ReadAgainButton onClick={onReadAgain} />
      ) : (
        <AbsenceRemedyButton className={isCompact ? "items-end" : "items-center"} />
      )}
    </NoteLayout>
  );
}

/** Props of the two ways a note is laid out. */
interface NoteLayoutProps {
  text: PlaceNoteText;
  /** The button, if there is one. */
  children: ReactNode;
}

function FullPageNote({ text: { icon, title, explanation }, children }: NoteLayoutProps) {
  return (
    <EmptyNote icon={icon} title={title}>
      {explanation}
      {children}
    </EmptyNote>
  );
}

/** The note as one line in a box of its own, under the files to send. */
function OneLineNote({ text, children }: NoteLayoutProps) {
  const Icon = text.icon;
  return (
    <div className="flex shrink-0 animate-in items-center gap-3 rounded-lg border border-white/10 px-3 py-3 duration-standard fade-in">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span>{text.title}</span>
        <span className="text-xs text-muted-foreground">{text.explanation}</span>
      </span>
      {children}
    </div>
  );
}

function ReadAgainButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="outline" size="sm" onClick={onClick}>
      <RotateCw />
      Try again
    </Button>
  );
}

/** Says that the MP3 library is being read: it shows only when reading takes longer than a moment. */
function ReadingNote() {
  return (
    <p className="animate-in p-6 text-center text-sm text-muted-foreground delay-[var(--motion-slow)] duration-slow fill-mode-backwards fade-in">
      Reading MP3 library…
    </p>
  );
}
