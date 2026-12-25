import { FolderOpen, RotateCcw } from "lucide-react";
import { isDownloadUnfinished, type Download } from "@shared/downloads/download";
import { isolateDirection } from "@shared/text/text-direction";
import { IconButton } from "@/components/icon-button";
import { DownloadControlButtons } from "@/downloads/download-control-buttons";
import { DownloadStateNote } from "@/downloads/download-state-note";
import { DownloadTitle } from "@/downloads/download-title";
import { OWN_FILE_ICONS } from "@/downloads/own-file-icons";
import { runDownloadRequest } from "@/downloads/run-download-request";
import { PageLinkButtons } from "@/components/page-link-buttons";
import { formatSize, formatSizeProgress, formatSpeed } from "@/format/formats";
import { retryDownload } from "@/platform/downloads";
import { showFileInFolder } from "@/platform/folders";

/** Props of the row and its parts. */
interface DownloadRowProps {
  download: Download;
}

/**
 * One download: its title and album, how far it is with its time, its size and speed, and its buttons
 * (Open in browser and Copy link; Pause or Continue, and Cancel, until it ends; Retry once it failed or was
 * cancelled; Show in folder once finished). A failed or held one shows why.
 */
export function DownloadRow({ download }: DownloadRowProps) {
  return (
    <li className="grid animate-in grid-cols-[minmax(0,1fr)_13rem_7rem_8.25rem] items-center gap-x-4 border-t border-white/5 px-3 py-2 text-sm duration-standard fade-in first:border-t-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <DownloadFormIcon download={download} />
          <DownloadTitle title={download.title} form={download.form} />
        </span>
        <span dir="auto" className="max-w-full self-start truncate text-xs text-muted-foreground">
          {describeSavedAs(download)}
        </span>
        {(download.state === "failed" || download.state === "held") && download.failureReason && (
          <span
            role="alert"
            className="animate-in text-xs text-amber-300 duration-standard fade-in"
          >
            {download.failureReason}
          </span>
        )}
      </div>
      <DownloadStateNote download={download} layout="full" />
      <DownloadSizeNote download={download} />
      <DownloadRowButtons download={download} />
    </li>
  );
}

/** Marks a file saved for itself (e.g. an audio file, a video); a file for the MP3 library has no mark. */
function DownloadFormIcon({ download }: DownloadRowProps) {
  if (download.form === "sound") {
    return null;
  }
  const Icon = OWN_FILE_ICONS[download.form];
  return <Icon aria-hidden className="size-3.5 shrink-0 text-sky-200" />;
}

/** Writes what a download is saved as, e.g. the album for the MP3 library, or "Video · 720p". */
function describeSavedAs({ form, albumName, qualityLabel }: Download): string {
  switch (form) {
    case "sound":
      return albumName;
    case "mp3File":
      return joinParts("MP3", albumName);
    case "originalAudio":
      return joinParts("Original audio", qualityLabel);
    case "video":
      return joinParts("Video", qualityLabel);
    case "linkedFile":
      return joinParts("File", qualityLabel);
  }
}

/** Joins a file's form with what is told of it, if anything, e.g. "MP3 · My album". */
function joinParts(formLabel: string, detail: string | null): string {
  return detail === null || detail === ""
    ? formLabel
    : `${formLabel} · ${isolateDirection(detail)}`;
}

/** How much of a download has arrived, and how fast it arrives while it does. */
function DownloadSizeNote({ download }: DownloadRowProps) {
  const speed = download.fetchSpeedBytesPerSecond;
  return (
    <span className="flex flex-col gap-0.5 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      <span>{describeSize(download)}</span>
      {download.state === "fetching" && speed !== null && (
        <span className="animate-in duration-standard fade-in">{formatSpeed(speed)}</span>
      )}
    </span>
  );
}

/** Writes how much of a download has arrived, e.g. "12.0 / 72.4 MB"; its whole size once it is here. */
function describeSize(download: Download): string {
  const { state, receivedBytes, totalBytes } = download;
  const isArriving = isDownloadUnfinished(download) && state !== "converting";
  if (isArriving && receivedBytes > 0 && totalBytes !== null && receivedBytes < totalBytes) {
    return formatSizeProgress(receivedBytes, totalBytes);
  }
  const knownBytes = totalBytes ?? receivedBytes;
  return knownBytes > 0 ? formatSize(knownBytes) : "";
}

/** What can be done with the download as it stands. */
function DownloadRowButtons({ download }: DownloadRowProps) {
  return (
    <span className="flex justify-end">
      <PageLinkButtons url={download.pageUrl} />
      {isDownloadUnfinished(download) ? (
        <DownloadControlButtons download={download} />
      ) : (
        <EndedDownloadButton download={download} />
      )}
    </span>
  );
}

/** Shows a finished download's file in its folder; runs one that failed or was cancelled again. */
function EndedDownloadButton({ download }: DownloadRowProps) {
  const { state, filePath } = download;
  if (state === "finished" && filePath !== null) {
    return (
      <IconButton
        label="Show in folder"
        onClick={() => runDownloadRequest(showFileInFolder(filePath))}
      >
        <FolderOpen />
      </IconButton>
    );
  }
  return (
    <IconButton label="Retry" onClick={() => runDownloadRequest(retryDownload(download.id))}>
      <RotateCcw />
    </IconButton>
  );
}
