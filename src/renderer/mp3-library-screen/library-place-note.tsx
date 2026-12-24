import { Headphones, Music, Unplug } from "lucide-react";
import { EmptyNote } from "@/components/empty-note";
import { ChooseMp3LibraryFolderButton } from "@/mp3-library/choose-mp3-library-folder-button";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import type { OptionIcon } from "@/settings/setting-options";

/** What is said in place of the MP3 library's files while there are none to show. */
interface PlaceNoteText {
  icon: OptionIcon;
  title: string;
  /** What to do about it. */
  explanation: string;
  /** True where choosing the MP3 library's folder (again) helps. */
  offersFolderChoice: boolean;
}

const NO_FOLDER_TEXT: PlaceNoteText = {
  icon: Headphones,
  title: "No MP3 library selected",
  explanation:
    "Choose the folder to send MP3 files to: on an MP3 player, a memory card, or this PC.",
  offersFolderChoice: true,
};

const NOT_CONNECTED_TEXT: PlaceNoteText = {
  icon: Unplug,
  title: "MP3 library not connected",
  explanation:
    "Its files appear here once it is connected. If it isn't found, choose its folder again.",
  offersFolderChoice: true,
};

const EMPTY_TEXT: PlaceNoteText = {
  icon: Music,
  title: "MP3 library is empty",
  explanation: "Files you send appear here, by album.",
  offersFolderChoice: false,
};

/** Props of `LibraryPlaceNote`. */
interface LibraryPlaceNoteProps {
  /** True once the MP3 library's folder was read, while it is connected. */
  isRead: boolean;
  /** True under the files to send: the note is then one line in a box; otherwise it fills the page. */
  isCompact: boolean;
}

/**
 * Stands in the place of the MP3 library's files while there are none to show: no folder was chosen for it,
 * it isn't connected, it is being read, or it is empty.
 */
export function LibraryPlaceNote({ isRead, isCompact }: LibraryPlaceNoteProps) {
  const hasChosenFolder = useMp3LibraryStatus((status) => status.chosenPathBelowDrive !== null);
  const isConnected = useMp3LibraryStatus((status) => status.folderPath !== null);
  if (isConnected && !isRead) {
    return <ReadingNote />;
  }
  const text = isConnected ? EMPTY_TEXT : hasChosenFolder ? NOT_CONNECTED_TEXT : NO_FOLDER_TEXT;
  return isCompact ? <OneLineNote text={text} /> : <FullPageNote text={text} />;
}

function FullPageNote({ text }: { text: PlaceNoteText }) {
  return (
    <EmptyNote icon={text.icon} title={text.title}>
      {text.explanation}
      {text.offersFolderChoice && (
        <ChooseMp3LibraryFolderButton label="Choose folder…" className="items-center" />
      )}
    </EmptyNote>
  );
}

/** The note as one line in a box of its own, under the files to send. */
function OneLineNote({ text }: { text: PlaceNoteText }) {
  const { icon: Icon, title, explanation, offersFolderChoice } = text;
  return (
    <div className="flex shrink-0 animate-in items-center gap-3 rounded-lg border border-white/10 px-3 py-3 duration-standard fade-in">
      <Icon className="size-4 shrink-0 text-muted-foreground" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span>{title}</span>
        <span className="text-xs text-muted-foreground">{explanation}</span>
      </span>
      {offersFolderChoice && (
        <ChooseMp3LibraryFolderButton label="Choose folder…" className="items-end" />
      )}
    </div>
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
