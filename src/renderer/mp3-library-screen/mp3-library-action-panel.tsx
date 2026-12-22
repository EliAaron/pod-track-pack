import { useState } from "react";
import { Send, WandSparkles } from "lucide-react";
import { cn } from "cn";
import { ProgressBar } from "@/components/progress-bar";
import { WorkTimesNote } from "@/components/work-times-note";
import { formatSize } from "@/format/formats";
import { useMp3LibraryAction, type Mp3LibraryAction } from "@/mp3-library/mp3-library-action";

/**
 * A panel at the top of the MP3 library screen while files are sent to the MP3 library or organized in
 * it: what is being done, the time left of its whole time, a wide bar of how far it is, and which file
 * it is at. It opens and closes smoothly, pushing what is below it gently; while it closes, it still
 * shows where the work was last.
 */
export function Mp3LibraryActionPanel() {
  const action = useMp3LibraryAction();
  const shownAction = useLastPresent(action);
  const isOpen = action !== null;
  return (
    <div
      aria-hidden={!isOpen}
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

/** What the panel shows: the work's name, times, and percent, the bar, and the file it is at. */
function Mp3LibraryActionCard({ action }: { action: Mp3LibraryAction }) {
  const isSending = action.kind === "sending";
  const Icon = isSending ? Send : WandSparkles;
  const title = isSending ? "Sending to the MP3 library" : "Organizing the MP3 library's files";
  return (
    <div
      role="status"
      className="mb-4 flex items-center gap-4 rounded-lg border border-sky-300/20 bg-sky-300/5 px-4 py-3"
    >
      <Icon className="size-5 shrink-0 text-sky-300" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline gap-3 text-sm">
          <span className="font-medium">{title}</span>
          <WorkTimesNote times={action.times} className="ml-auto" />
          <span className="text-sky-200 tabular-nums">
            {Math.round(action.doneFraction * 100)}%
          </span>
        </div>
        <ProgressBar fraction={action.doneFraction} label={title} className="h-2 w-full" />
        <ActionFileLine action={action} />
      </div>
    </div>
  );
}

/** Which file of how many the work is at, its name, and for a sending how much is copied of how much. */
function ActionFileLine({ action }: { action: Mp3LibraryAction }) {
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      <span className="shrink-0 tabular-nums">
        File {action.currentFileNumber} of {action.totalCount}
      </span>
      {action.currentFileName && (
        <>
          <span aria-hidden className="shrink-0">
            ·
          </span>
          <span className="min-w-0 truncate">
            <bdi>{action.currentFileName}</bdi>
          </span>
        </>
      )}
      {action.sizes && (
        <span className="ml-auto shrink-0 tabular-nums">
          {formatSize(action.sizes.doneBytes)} of {formatSize(action.sizes.totalBytes)}
        </span>
      )}
    </div>
  );
}

/**
 * Returns the value, or while it is null the last value it had (e.g. for a panel that still shows its
 * content while it closes); null until it first has one.
 */
function useLastPresent<TValue>(value: TValue | null): TValue | null {
  const [lastValue, setLastValue] = useState(value);
  if (value !== null && value !== lastValue) {
    // Kept from this drawing for later ones: React draws again at once, before showing anything
    setLastValue(value);
  }
  return value ?? lastValue;
}
