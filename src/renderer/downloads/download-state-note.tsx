import { Check, TriangleAlert } from "lucide-react";
import type { Download } from "@shared/downloads/download";
import { ProgressBar } from "@/components/progress-bar";
import { WithTooltip } from "@/components/with-tooltip";

/** Props of `DownloadStateNote`. */
interface DownloadStateNoteProps {
  download: Download;
  /** Classes of the progress bar, e.g. its width; a small bar when not given. */
  progressBarClassName?: string;
}

/**
 * Where a download stands, in a few words: waiting, how far fetching or converting is (with a small bar),
 * finished, cancelled, or failed (the reason on hover). Fades in when the state changes.
 */
export function DownloadStateNote({
  download,
  progressBarClassName = "w-14",
}: DownloadStateNoteProps) {
  return (
    <span
      key={download.state}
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
      return (
        <FetchingNote
          fetchedFraction={download.fetchedFraction}
          progressBarClassName={progressBarClassName}
        />
      );
    case "converting":
      return (
        <ConvertingNote
          convertedFraction={download.convertedFraction}
          progressBarClassName={progressBarClassName}
        />
      );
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

/** How far fetching is: a small bar and the percent, where the size is known. */
function FetchingNote({
  fetchedFraction,
  progressBarClassName,
}: {
  fetchedFraction: number | null;
  progressBarClassName: string;
}) {
  return (
    <>
      <ProgressBar
        fraction={fetchedFraction}
        label="Downloading"
        className={progressBarClassName}
      />
      <span className="text-sky-200 tabular-nums">
        {fetchedFraction === null ? "Downloading" : `${Math.round(fetchedFraction * 100)}%`}
      </span>
    </>
  );
}

/** Converting: the word alone until it is known how far it is, then a small bar and the percent. */
function ConvertingNote({
  convertedFraction,
  progressBarClassName,
}: {
  convertedFraction: number | null;
  progressBarClassName: string;
}) {
  if (convertedFraction === null) {
    return <span className="animate-pulse text-sky-200">Converting</span>;
  }
  return (
    <>
      <ProgressBar
        fraction={convertedFraction}
        label="Converting"
        className={progressBarClassName}
      />
      <span className="text-sky-200 tabular-nums">
        Converting {Math.round(convertedFraction * 100)}%
      </span>
    </>
  );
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
