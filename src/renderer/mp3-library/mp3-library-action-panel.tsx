import { useState } from "react";
import { ArrowLeftRight, Send, Square, WandSparkles } from "lucide-react";
import { cn } from "cn";
import { ProgressBar } from "@/components/progress-bar";
import { Button } from "@/components/ui/button";
import { WorkTimesNote } from "@/components/work-times-note";
import { formatSizeProgress } from "@/format/formats";
import { useLastPresent } from "@/hooks/use-last-present";
import { stopMp3LibraryCopying } from "@/platform/mp3-library";
import type { OptionIcon } from "@/settings/setting-options";
import type { Mp3LibraryAction } from "./mp3-library-action";

const ACTION_ICONS: Readonly<Record<Mp3LibraryAction["kind"], OptionIcon>> = {
  sending: Send,
  organizing: WandSparkles,
  transfer: ArrowLeftRight,
};

/** Props of `Mp3LibraryActionPanel`. */
interface Mp3LibraryActionPanelProps {
  /** The work to show; null while there is none. */
  action: Mp3LibraryAction | null;
}

/**
 * A panel at the top of a page while files are sent to its MP3 library, organized in it, or copied between
 * it and another one: what is being done, its time, a wide bar of how far it is, which file it is at, and
 * for a copying a button that stops it. It opens and closes smoothly, pushing what is below it gently; while
 * it closes, it still shows where the work was last.
 */
export function Mp3LibraryActionPanel({ action }: Mp3LibraryActionPanelProps) {
  const shownAction = useLastPresent(action);
  const isOpen = action !== null;
  return (
    <div
      aria-hidden={!isOpen}
      inert={!isOpen}
      className={cn(
        "grid shrink-0 transition-[grid-template-rows,opacity] duration-standard",
        isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className="min-h-0 overflow-hidden">
        {shownAction && <Mp3LibraryActionCard action={shownAction} />}
      </div>
    </div>
  );
}

/** What the panel shows: the work's name, time, and percent, the bar, the file it is at, and Stop. */
function Mp3LibraryActionCard({ action }: { action: Mp3LibraryAction }) {
  const Icon = ACTION_ICONS[action.kind];
  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-4 rounded-lg border border-sky-300/20 bg-sky-300/5 px-4 py-3"
    >
      <Icon className="size-5 shrink-0 text-sky-300" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline gap-3 text-sm">
          <span className="min-w-0 truncate font-medium">{action.title}</span>
          <WorkTimesNote times={action.times} className="ml-auto" />
          <span className="text-sky-200 tabular-nums">
            {Math.round(action.doneFraction * 100)}%
          </span>
        </div>
        <ProgressBar fraction={action.doneFraction} label={action.title} className="h-2 w-full" />
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          {action.totalCount === 0 ? "Preparing…" : <CurrentFile action={action} />}
        </div>
      </div>
      {action.kind !== "organizing" && (
        // Another copying gets a button that can be pressed again
        <StopCopyingButton key={action.times.startedAtMilliseconds} libraryId={action.libraryId} />
      )}
    </div>
  );
}

/** The button that stops a library's copying; once pressed it is off until the copying has ended. */
function StopCopyingButton({ libraryId }: { libraryId: string }) {
  const [isStopping, setIsStopping] = useState(false);
  const stop = () => {
    setIsStopping(true);
    // How it ended shows in the library's status
    stopMp3LibraryCopying(libraryId).catch((error: unknown) =>
      console.error("Could not stop the copying.", error),
    );
  };
  return (
    <Button variant="outline" size="sm" className="shrink-0" disabled={isStopping} onClick={stop}>
      <Square />
      Stop
    </Button>
  );
}

/** Which file of how many the work is at, its name, and for a copying how much is copied of how much. */
function CurrentFile({ action }: { action: Mp3LibraryAction }) {
  return (
    <>
      <span className="shrink-0 tabular-nums">
        File {action.currentFileNumber} / {action.totalCount}
      </span>
      {action.currentFileName && (
        <>
          <span aria-hidden className="shrink-0">
            ·
          </span>
          {/* Left to right also with a Hebrew title in it, as the lists show a file's name */}
          <span dir="ltr" className="min-w-0 truncate">
            {action.currentFileName}
          </span>
        </>
      )}
      {action.sizes && (
        <span className="ml-auto shrink-0 tabular-nums">
          {formatSizeProgress(action.sizes.doneBytes, action.sizes.totalBytes)}
        </span>
      )}
    </>
  );
}
