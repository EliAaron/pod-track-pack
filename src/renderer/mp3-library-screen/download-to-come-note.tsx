import { RotateCcw } from "lucide-react";
import { cn } from "cn";
import {
  isDownloadStarting,
  isDownloadUnfinished,
  type Download,
} from "@shared/downloads/download";
import { readDownloadDoneFraction } from "@shared/downloads/download-progress";
import { IconButton } from "@/components/icon-button";
import { WithTooltip } from "@/components/with-tooltip";
import { GoOnOrPauseButton } from "@/downloads/download-control-buttons";
import { describeDownloadHold } from "@/downloads/download-hold";
import { runDownloadRequest } from "@/downloads/run-download-request";
import { RowFill } from "@/mp3-library-lists/row-fill";
import { retryDownload } from "@/platform/downloads";

/** The key of a row's download among the row's fillings. */
const DOWNLOAD_FILLING_KEY = "download";

/** Props of `DownloadFill`. */
interface DownloadFillProps {
  /** The download whose file is still to come; undefined once the file is there. */
  download: Download | undefined;
}

/**
 * The grey fill of a row among the files to send while its file is downloaded: as far as the download is.
 * It glows and fades away once the file is there, and is taken back when the download fails or is on hold.
 */
export function DownloadFill({ download }: DownloadFillProps) {
  const fraction = download ? readShownFraction(download) : null;
  return (
    <RowFill
      filling={fraction === null ? null : { key: DOWNLOAD_FILLING_KEY, tone: "download", fraction }}
      hasEndedWell={() => download === undefined}
    />
  );
}

/** How far a download's fill is (0 to 1); null where it has nothing to show (e.g. it hasn't begun). */
function readShownFraction(download: Download): number | null {
  const fraction = readDownloadDoneFraction(download);
  return fraction === 0 && download.state === "waiting" ? null : fraction;
}

/** How a download's standing reads: going on, standing still, or in trouble. */
type StandingTone = "going" | "still" | "trouble";

/** Where a download stands, in a word. */
interface DownloadStanding {
  text: string;
  tone: StandingTone;
  /** More about it, for the tooltip (e.g. why it failed). */
  detail?: string;
}

const STANDING_TONE_CLASSES: Record<StandingTone, string> = {
  going: "text-foreground",
  still: "text-muted-foreground",
  trouble: "text-amber-300",
};

/** Props of `DownloadToComeNote`. */
interface DownloadToComeNoteProps {
  download: Download;
}

/**
 * Where a download whose file is still to come stands, at the place of a file's size: e.g. "Starting",
 * "42%", "Queued", "Paused" (why it failed or is on hold on hover), and the button that pauses it, lets
 * it continue, or tries it again. Cancel is among the row's own buttons (see `ToSendFileRow`).
 */
export function DownloadToComeNote({ download }: DownloadToComeNoteProps) {
  const standing = describeStanding(download);
  return (
    <span className="flex shrink-0 items-center gap-1 text-xs whitespace-nowrap tabular-nums">
      <WithTooltip text={standing.detail}>
        <span
          key={download.state}
          className={cn(
            "animate-in duration-standard fade-in",
            STANDING_TONE_CLASSES[standing.tone],
          )}
        >
          {standing.text}
        </span>
      </WithTooltip>
      {download.state === "failed" ? (
        <IconButton
          label="Retry"
          size="small"
          onClick={() => runDownloadRequest(retryDownload(download.id))}
        >
          <RotateCcw />
        </IconButton>
      ) : (
        isDownloadUnfinished(download) && <GoOnOrPauseButton download={download} size="small" />
      )}
    </span>
  );
}

function describeStanding(download: Download): DownloadStanding {
  switch (download.state) {
    case "waiting":
      return { text: "Queued", tone: "still" };
    case "paused":
      return { text: "Paused", tone: "still" };
    case "cancelled":
      return { text: "Cancelled", tone: "still" };
    case "converting":
      return { text: "Converting", tone: "going" };
    case "held":
      return { text: "On hold", tone: "trouble", detail: describeDownloadHold(download) };
    case "failed":
      return { text: "Failed", tone: "trouble", detail: download.failureReason ?? undefined };
    case "fetching":
    case "finished":
      return { text: describeFetching(download), tone: "going" };
  }
}

/** How far a download being fetched is: "Starting" until its file begins to arrive, then its percent. */
function describeFetching(download: Download): string {
  if (isDownloadStarting(download)) {
    return "Starting";
  }
  const fraction = readDownloadDoneFraction(download);
  return fraction === null ? "Downloading" : `${Math.round(fraction * 100)}%`;
}
