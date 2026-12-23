import type { ReactNode } from "react";
import { Clock, Download, Pause, Play, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { isDownloadPausable } from "@shared/downloads/download";
import { IconButton } from "@/components/icon-button";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { WorkTimesNote } from "@/components/work-times-note";
import { formatCount } from "@/format/formats";
import { showMainWindowScreen } from "@/main-window-state/main-window-screens";
import { continueAllDownloads, pauseAllDownloads } from "@/platform/downloads";
import { summarizeDownloads, useDownloadBatch, useDownloads } from "./downloads-status";
import { runDownloadRequest } from "./run-download-request";

/**
 * The downloads' half of the strip along the window's bottom: how many downloads run, how far they are
 * together with their time, Pause all and Continue all, and how many are paused, on hold, or failed. A
 * click on its text shows the Downloads screen.
 */
export function DownloadsStripPart() {
  const downloads = useDownloads();
  const { activeCount, pausedCount, heldCount, failedCount } = summarizeDownloads(downloads);
  const batch = useDownloadBatch();
  return (
    <div className="flex min-w-0 items-center gap-3 text-xs whitespace-nowrap text-muted-foreground">
      <ShowDownloadsButton>
        {activeCount === 0 ? (
          "No active downloads"
        ) : (
          <span className="flex animate-in items-center gap-2 text-foreground duration-standard fade-in">
            <Download className="size-3.5" />
            {formatCount(activeCount, "active download")}
            <ProgressBar
              fraction={batch?.doneFraction ?? null}
              label="All downloads"
              className="hidden w-24 @5xl:block"
            />
            <span className="tabular-nums">{Math.round((batch?.doneFraction ?? 0) * 100)}%</span>
          </span>
        )}
      </ShowDownloadsButton>
      {batch && <WorkTimesNote times={batch.times} className="hidden self-center @3xl:inline" />}
      {downloads.some(isDownloadPausable) && (
        <AllDownloadsButton label="Pause all" icon={<Pause />} request={pauseAllDownloads} />
      )}
      {pausedCount > 0 && (
        <span className="flex items-center gap-1">
          <CountNote text={`${pausedCount} paused`} className="text-foreground" />
          <AllDownloadsButton label="Continue all" icon={<Play />} request={continueAllDownloads} />
        </span>
      )}
      {heldCount > 0 && (
        <CountNote icon={<Clock />} text={`${heldCount} on hold`} className="text-amber-200" />
      )}
      {failedCount > 0 && (
        <CountNote
          icon={<TriangleAlert />}
          text={`${failedCount} failed`}
          className="text-amber-300"
        />
      )}
    </div>
  );
}

/** A part of the strip's text that shows the Downloads screen when clicked. */
function ShowDownloadsButton({ children }: { children: ReactNode }) {
  return (
    <WithTooltip text="Show downloads" side="top">
      <button
        type="button"
        onClick={() => showMainWindowScreen("downloads")}
        className="flex shrink-0 items-center transition-colors hover:text-foreground"
      >
        {children}
      </button>
    </WithTooltip>
  );
}

/** Props of `AllDownloadsButton`. */
interface AllDownloadsButtonProps {
  label: string;
  icon: ReactNode;
  /** What a click asks for, of all the downloads it is for. */
  request: () => Promise<void>;
}

/** A small button for all the downloads together: Pause all, or Continue all. */
function AllDownloadsButton({ label, icon, request }: AllDownloadsButtonProps) {
  return (
    <span className="flex animate-in duration-standard fade-in">
      <IconButton label={label} size="small" onClick={() => runDownloadRequest(request())}>
        {icon}
      </IconButton>
    </span>
  );
}

/** Props of `CountNote`. */
interface CountNoteProps {
  icon?: ReactNode;
  /** E.g. "2 paused". */
  text: string;
  /** Its color. */
  className: string;
}

/** How many downloads stand in one way, with its icon if it has one. */
function CountNote({ icon, text, className }: CountNoteProps) {
  return (
    <ShowDownloadsButton>
      <span
        className={cn(
          "flex animate-in items-center gap-1.5 duration-standard fade-in [&_svg]:size-3.5",
          className,
        )}
      >
        {icon}
        {text}
      </span>
    </ShowDownloadsButton>
  );
}
