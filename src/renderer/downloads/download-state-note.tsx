import { Check, Clock, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { Download } from "@shared/downloads/download";
import { readDownloadDoneFraction } from "@shared/downloads/download-progress";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { WorkTimesNote } from "@/components/work-times-note";
import { formatTimeOfDay, formatTimeTaken } from "@/format/formats";

/**
 * How much a note shows: a compact one fits a list's column (a small bar, the percent, and the times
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
 * and the time left of its whole time), finished, cancelled, held (when it is tried again on hover), or
 * failed (the reason on hover). Fades in when that changes.
 */
export function DownloadStateNote({ download, layout = "compact" }: DownloadStateNoteProps) {
  const isWorkedOn = download.state === "fetching" || download.state === "converting";
  return (
    <span
      // One note through fetching and converting, so its bar goes on filling from one to the other
      key={isWorkedOn ? "workedOn" : download.state}
      className={cn(
        "flex min-w-0 animate-in flex-col text-xs duration-standard fade-in",
        layout === "full" ? "gap-1" : "gap-0.5",
      )}
    >
      <DownloadStateContent download={download} layout={layout} />
    </span>
  );
}

function DownloadStateContent({ download, layout }: Required<DownloadStateNoteProps>) {
  switch (download.state) {
    case "waiting":
      return <span className="text-muted-foreground">Waiting</span>;
    case "fetching":
    case "converting":
      return layout === "full" ? (
        <FullProgressNote download={download} />
      ) : (
        <CompactProgressNote download={download} />
      );
    case "finished":
      return <FinishedNote download={download} showsTimeTaken={layout === "full"} />;
    case "cancelled":
      return <span className="text-muted-foreground">Cancelled</span>;
    case "held":
      return <HeldNote download={download} />;
    case "failed":
      return <FailedNote reason={download.failureReason} />;
  }
}

/** How a download that is worked on shows its progress. */
interface ProgressView {
  /** How far it is as a whole (0 to 1); null while that can't be told. */
  doneFraction: number | null;
  /** What has arrived of a sound, shown lighter behind the fill (it is converted as it arrives). */
  bufferedFraction: number | null;
  /** What it is doing now, e.g. "Downloading", "Merging video and audio". */
  stepLabel: string;
  /** True while its step can't tell how far it is: the step's name then pulses. */
  isStepUntold: boolean;
}

function readProgressView(download: Download): ProgressView {
  const isConverting = download.state === "converting";
  return {
    doneFraction: readDownloadDoneFraction(download),
    bufferedFraction: isConvertedAsItArrives(download) ? download.fetchedFraction : null,
    stepLabel: describeStep(download),
    isStepUntold: isConverting
      ? download.convertedFraction === null
      : download.fetchedFraction === null,
  };
}

/** True for a download whose sound is written as an MP3 file while it arrives. */
function isConvertedAsItArrives(download: Download): boolean {
  return download.form === "sound" || download.form === "mp3File";
}

/** Names what a download that is worked on is doing now. */
function describeStep(download: Download): string {
  if (download.state !== "converting") {
    return "Downloading";
  }
  return download.form === "video" ? "Merging video and audio" : "Converting";
}

function toPercentText(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

/** A small bar with the percent beside it and the times under them; the step's name on hover. */
function CompactProgressNote({ download }: { download: Download }) {
  const progress = readProgressView(download);
  return (
    <WithTooltip text={progress.stepLabel}>
      <span className="flex flex-col gap-0.5">
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <ProgressBar
            fraction={progress.doneFraction}
            bufferedFraction={progress.bufferedFraction}
            label={progress.stepLabel}
            className="w-12"
          />
          <span
            className={cn("text-sky-200 tabular-nums", progress.isStepUntold && "animate-pulse")}
          >
            {progress.doneFraction === null || progress.isStepUntold
              ? progress.stepLabel
              : toPercentText(progress.doneFraction)}
          </span>
        </span>
        {download.times && <WorkTimesNote times={download.times} />}
      </span>
    </WithTooltip>
  );
}

/** The step's name and the percent, a bar across the space under them, and the times under it. */
function FullProgressNote({ download }: { download: Download }) {
  const progress = readProgressView(download);
  return (
    <>
      <span className="flex items-baseline justify-between gap-2 whitespace-nowrap text-sky-200">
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
        label={progress.stepLabel}
        className="w-full"
      />
      {download.times && <WorkTimesNote times={download.times} />}
    </>
  );
}

/** A finished download: a check and "Downloaded", and how long it took where there is room. */
function FinishedNote({
  download,
  showsTimeTaken,
}: {
  download: Download;
  showsTimeTaken: boolean;
}) {
  const { times, endedAtMilliseconds } = download;
  return (
    <>
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        <Check className="size-3.5 text-emerald-400" />
        <span className="text-emerald-300">Downloaded</span>
      </span>
      {showsTimeTaken && times && endedAtMilliseconds !== null && (
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          {formatTimeTaken(times.startedAtMilliseconds, endedAtMilliseconds)}
        </span>
      )}
    </>
  );
}

/** A held download: a clock and "Held", why and when it is tried again on hover. */
function HeldNote({ download }: { download: Download }) {
  const { failureReason, retryAtMilliseconds } = download;
  const retryLine =
    retryAtMilliseconds === null
      ? null
      : `It is tried again by itself at ${formatTimeOfDay(retryAtMilliseconds)}.`;
  const tooltipText = [failureReason, retryLine].filter((line) => line !== null).join("\n");
  return (
    <WithTooltip text={tooltipText === "" ? undefined : tooltipText}>
      <span className="flex items-center gap-1.5 whitespace-nowrap text-amber-200">
        <Clock className="size-3.5" />
        {retryAtMilliseconds === null
          ? "Held"
          : `Held till ${formatTimeOfDay(retryAtMilliseconds)}`}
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
