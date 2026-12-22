import { Check, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import type { Download } from "@shared/downloads/download";
import { readDownloadDoneFraction } from "@shared/downloads/download-progress";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";

/** Props of `DownloadStateNote`. */
interface DownloadStateNoteProps {
  download: Download;
  /** Classes of the progress bar, e.g. its width; a small bar when not given. */
  progressBarClassName?: string;
}

/**
 * Where a download stands, in a few words: waiting, how far it is (with a small bar, through fetching and
 * converting alike), finished, cancelled, or failed (the reason on hover). Fades in when that changes.
 */
export function DownloadStateNote({
  download,
  progressBarClassName = "w-14",
}: DownloadStateNoteProps) {
  const isWorkedOn = download.state === "fetching" || download.state === "converting";
  return (
    <span
      // One note through fetching and converting, so its bar goes on filling from one to the other
      key={isWorkedOn ? "workedOn" : download.state}
      className="flex animate-in items-center gap-1.5 text-xs whitespace-nowrap duration-standard fade-in"
    >
      <DownloadStateContent download={download} progressBarClassName={progressBarClassName} />
    </span>
  );
}

function DownloadStateContent({
  download,
  progressBarClassName,
}: Required<DownloadStateNoteProps>) {
  switch (download.state) {
    case "waiting":
      return <span className="text-muted-foreground">Waiting</span>;
    case "fetching":
    case "converting":
      return <ProgressNote download={download} progressBarClassName={progressBarClassName} />;
    case "finished":
      return (
        <>
          <Check className="size-3.5 text-emerald-400" />
          <span className="text-emerald-300">Downloaded</span>
        </>
      );
    case "cancelled":
      return <span className="text-muted-foreground">Cancelled</span>;
    case "failed":
      return <FailedNote reason={download.failureReason} />;
  }
}

/**
 * How far a download is as a whole: a small bar that fills through fetching and converting (what has
 * arrived of a sound shown lighter behind it, as it is converted while it arrives), and the percent. Once
 * only converting is left, the percent says so; the word alone pulses while converting can't tell how
 * far it is.
 */
function ProgressNote({ download, progressBarClassName }: Required<DownloadStateNoteProps>) {
  const doneFraction = readDownloadDoneFraction(download);
  const isConverting = download.state === "converting";
  const isConvertingUntold = isConverting && download.convertedFraction === null;
  return (
    <>
      <ProgressBar
        fraction={doneFraction}
        bufferedFraction={download.form === "sound" ? download.fetchedFraction : null}
        label={isConverting ? "Converting" : "Downloading"}
        className={progressBarClassName}
      />
      <span className={cn("text-sky-200 tabular-nums", isConvertingUntold && "animate-pulse")}>
        {describeProgress(doneFraction, isConverting, isConvertingUntold)}
      </span>
    </>
  );
}

/** Writes how far a download is, e.g. "45%", "Converting 80%"; the word alone where that isn't told. */
function describeProgress(
  doneFraction: number | null,
  isConverting: boolean,
  isConvertingUntold: boolean,
): string {
  if (isConvertingUntold) {
    return "Converting";
  }
  if (doneFraction === null) {
    return "Downloading";
  }
  const percent = `${Math.round(doneFraction * 100)}%`;
  return isConverting ? `Converting ${percent}` : percent;
}

/** A failed download: a warning sign and "Failed", the reason on hover. */
function FailedNote({ reason }: { reason: string | null }) {
  return (
    <WithTooltip text={reason ?? undefined}>
      <span className="flex items-center gap-1.5 text-amber-300">
        <TriangleAlert className="size-3.5" />
        Failed
      </span>
    </WithTooltip>
  );
}
