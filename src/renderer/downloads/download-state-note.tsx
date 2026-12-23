import { Check, Clock, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { Download } from "@shared/downloads/download";
import { readDownloadDoneFraction } from "@shared/downloads/download-progress";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { WorkTimesNote } from "@/components/work-times-note";
import { formatCompletedIn, formatTimeOfDay } from "@/format/formats";

/**
 * How much a note shows: a compact one fits a list's column (a small bar, the percent, and the time
 * under them); a full one names the step and has a bar across its space.
 */
type DownloadStateNoteLayout = "compact" | "full";

/** Props of `DownloadStateNote`. */
interface DownloadStateNoteProps {
  download: Download;
  /** Compact when not given. */
  layout?: DownloadStateNoteLayout;
}

/**
 * Where a download stands, in a few words: waiting, how far it is (a bar that fills through its steps,
 * and its time), paused where it was, finished, cancelled, held (when it is tried again on hover), or
 * failed (the reason on hover). Fades in when that changes.
 */
export function DownloadStateNote({ download, layout = "compact" }: DownloadStateNoteProps) {
  return (
    <span
      // One note while its bar shows, so the bar goes on from one step to the other, and through a pause
      key={hasProgressBar(download) ? "progress" : download.state}
      className={cn(
        "flex min-w-0 animate-in flex-col text-xs duration-standard fade-in",
        layout === "full" ? "gap-1" : "gap-0.5",
      )}
    >
      <DownloadStateContent download={download} layout={layout} />
    </span>
  );
}

/** True for a download that shows a bar: one worked on or paused, or waiting with a part already done. */
function hasProgressBar(download: Download): boolean {
  switch (download.state) {
    case "fetching":
    case "converting":
    case "paused":
      return true;
    case "waiting":
      return (readDownloadDoneFraction(download) ?? 0) > 0;
    default:
      return false;
  }
}

function DownloadStateContent({ download, layout }: Required<DownloadStateNoteProps>) {
  if (hasProgressBar(download)) {
    return layout === "full" ? (
      <FullProgressNote download={download} />
    ) : (
      <CompactProgressNote download={download} />
    );
  }
  switch (download.state) {
    case "finished":
      return <FinishedNote download={download} showsTimeTaken={layout === "full"} />;
    case "cancelled":
      return <span className="text-muted-foreground">Cancelled</span>;
    case "held":
      return <HeldNote download={download} />;
    case "failed":
      return <FailedNote reason={download.failureReason} />;
    default:
      return <span className="text-muted-foreground">Waiting</span>;
  }
}

/** How a download shows its progress. */
interface ProgressView {
  /** How far it is as a whole (0 to 1); null while that can't be told. */
  doneFraction: number | null;
  /** What has arrived of a sound, shown lighter behind the fill (it is converted as it arrives). */
  bufferedFraction: number | null;
  /** What it is doing now, e.g. "Downloading", "Merging video and audio", "Paused". */
  stepLabel: string;
  /** True while it stands still: it is paused, or waits its turn to carry on. */
  isStill: boolean;
  /** True while its step can't tell how far it is: the step's name then pulses. */
  isStepUntold: boolean;
}

function readProgressView(download: Download): ProgressView {
  const isStill = download.state === "paused" || download.state === "waiting";
  const stepFraction =
    download.state === "converting" ? download.convertedFraction : download.fetchedFraction;
  return {
    doneFraction: readDownloadDoneFraction(download),
    bufferedFraction: isConvertedAsItArrives(download) ? download.fetchedFraction : null,
    stepLabel: describeStep(download),
    isStill,
    isStepUntold: !isStill && stepFraction === null,
  };
}

/** True for a download whose sound is written as an MP3 file while it arrives. */
function isConvertedAsItArrives(download: Download): boolean {
  return download.form === "sound" || download.form === "mp3File";
}

/** Names what a download that shows a bar is doing now. */
function describeStep({ state, form }: Download): string {
  switch (state) {
    case "paused":
      return "Paused";
    case "waiting":
      return "Waiting";
    case "converting":
      return form === "video" ? "Merging video and audio" : "Converting";
    default:
      return "Downloading";
  }
}

function toPercentText(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

/** The color of a progress's words: lit while it goes on, gray while it stands still. */
function readTextColorClassName({ isStill }: ProgressView): string {
  return isStill ? "text-muted-foreground" : "text-sky-200";
}

/**
 * A small bar with the percent beside it (the step's name on hover), and under them the time, or "Paused"
 * or "Waiting" while it stands still.
 */
function CompactProgressNote({ download }: { download: Download }) {
  const progress = readProgressView(download);
  return (
    <>
      <WithTooltip text={progress.stepLabel}>
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <ProgressBar
            fraction={progress.doneFraction}
            bufferedFraction={progress.bufferedFraction}
            isStill={progress.isStill}
            label={progress.stepLabel}
            className="w-12"
          />
          <span
            className={cn(
              "tabular-nums",
              readTextColorClassName(progress),
              progress.isStepUntold && "animate-pulse",
            )}
          >
            {progress.doneFraction === null || progress.isStepUntold
              ? progress.stepLabel
              : toPercentText(progress.doneFraction)}
          </span>
        </span>
      </WithTooltip>
      {progress.isStill && <span className="text-muted-foreground">{progress.stepLabel}</span>}
      {download.times && <WorkTimesNote times={download.times} />}
    </>
  );
}

/** The step's name and the percent, a bar across the space under them, and the time under it. */
function FullProgressNote({ download }: { download: Download }) {
  const progress = readProgressView(download);
  return (
    <>
      <span
        className={cn(
          "flex items-baseline justify-between gap-2 whitespace-nowrap",
          readTextColorClassName(progress),
        )}
      >
        <span className={cn("truncate", progress.isStepUntold && "animate-pulse")}>
          {progress.stepLabel}
        </span>
        {progress.doneFraction !== null && (
          <span className="tabular-nums">{toPercentText(progress.doneFraction)}</span>
        )}
      </span>
      <ProgressBar
        fraction={progress.doneFraction}
        bufferedFraction={progress.bufferedFraction}
        isStill={progress.isStill}
        label={progress.stepLabel}
        className="w-full"
      />
      {download.times && <WorkTimesNote times={download.times} />}
    </>
  );
}

/** A finished download: a check, and "Downloaded" or, where there is room, how long it took. */
function FinishedNote({
  download,
  showsTimeTaken,
}: {
  download: Download;
  showsTimeTaken: boolean;
}) {
  const { times, endedAtMilliseconds } = download;
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap text-emerald-300 tabular-nums">
      <Check className="size-3.5 text-emerald-400" />
      {showsTimeTaken && times && endedAtMilliseconds !== null
        ? formatCompletedIn(times.startedAtMilliseconds, endedAtMilliseconds)
        : "Downloaded"}
    </span>
  );
}

/** A held download: a clock and "On hold", why and when it is tried again on hover. */
function HeldNote({ download }: { download: Download }) {
  const { failureReason, retryAtMilliseconds } = download;
  const retryLine =
    retryAtMilliseconds === null ? null : `Next try at ${formatTimeOfDay(retryAtMilliseconds)}.`;
  const tooltipText = [failureReason, retryLine].filter((line) => line !== null).join("\n");
  return (
    <WithTooltip text={tooltipText === "" ? undefined : tooltipText}>
      <span className="flex items-center gap-1.5 whitespace-nowrap text-amber-200">
        <Clock className="size-3.5" />
        {retryAtMilliseconds === null
          ? "On hold"
          : `On hold until ${formatTimeOfDay(retryAtMilliseconds)}`}
      </span>
    </WithTooltip>
  );
}

/** A failed download: a warning sign and "Failed", the reason on hover. */
function FailedNote({ reason }: { reason: string | null }) {
  return (
    <WithTooltip text={reason ?? undefined}>
      <span className="flex items-center gap-1.5 whitespace-nowrap text-amber-300">
        <TriangleAlert className="size-3.5" />
        Failed
      </span>
    </WithTooltip>
  );
}
