import { cn } from "cn";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { WorkTimesNote } from "@/components/work-times-note";
import type { Mp3LibraryAction } from "./mp3-library-action";

/** Props of `Mp3LibraryActionNote`. */
interface Mp3LibraryActionNoteProps {
  action: Mp3LibraryAction;
  /** True beside other MP3 libraries: the time then shows only where the strip is wide. */
  isAmongOthers?: boolean;
}

/**
 * How far an MP3 library's work is (see `Mp3LibraryAction`), in the strip along the window's bottom: a thin
 * bar that fills as it goes, which file of how many it is at (the file's name on hover), and its time.
 */
export function Mp3LibraryActionNote({ action, isAmongOthers = false }: Mp3LibraryActionNoteProps) {
  return (
    <span className="flex items-center gap-2">
      <WithTooltip text={action.currentFileName || undefined} side="top">
        <span className="flex items-center gap-2 text-sky-200 tabular-nums">
          <ProgressBar
            fraction={action.doneFraction}
            label={action.title}
            className="hidden w-16 @5xl:block"
          />
          {action.totalCount === 0
            ? `${action.name}…`
            : `${action.name} ${action.currentFileNumber} / ${action.totalCount}`}
        </span>
      </WithTooltip>
      <WorkTimesNote
        times={action.times}
        className={cn("self-center", isAmongOthers && "hidden @7xl:inline")}
      />
    </span>
  );
}
