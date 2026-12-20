import { FolderOpen, RotateCcw, Video, X } from "lucide-react";
import { isDownloadActive, type Download } from "@shared/downloads/download";
import { IconButton } from "@/components/icon-button";
import { DownloadStateNote } from "@/downloads/download-state-note";
import { EpisodeTitle } from "@/episodes/episode-cells";
import { formatSize } from "@/format/formats";
import { cancelDownload, retryDownload } from "@/platform/downloads";
import { showFileInFolder } from "@/platform/folders";

/** Props of the row and its parts. */
interface DownloadRowProps {
  download: Download;
}

/**
 * One download: its title and album, how far it is, its size, and its button (Cancel while it waits or
 * runs, Try again once it failed or was cancelled, Show in folder once finished). A failed one shows why.
 */
export function DownloadRow({ download }: DownloadRowProps) {
  return (
    <li className="grid animate-in grid-cols-[minmax(0,1fr)_8rem_8rem_auto] items-center gap-x-4 border-t border-white/5 px-3 py-2 text-sm duration-standard fade-in first:border-t-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          {download.form === "video" && <Video className="size-3.5 shrink-0 text-sky-200" />}
          <EpisodeTitle title={download.title} />
        </span>
        <span dir="auto" className="truncate text-xs text-muted-foreground">
          {download.videoQualityLabel === null
            ? download.albumName
            : `Video file, ${download.videoQualityLabel}`}
        </span>
        {download.state === "failed" && download.failureReason && (
          <span
            role="alert"
            className="animate-in text-xs text-amber-300 duration-standard fade-in"
          >
            {download.failureReason}
          </span>
        )}
      </div>
      <DownloadStateNote download={download} />
      <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
        {describeSize(download)}
      </span>
      <DownloadRowButton download={download} />
    </li>
  );
}

/** Writes how much of a download has arrived, e.g. "12 MB of 72 MB"; its whole size once it is here. */
function describeSize({ state, receivedBytes, totalBytes }: Download): string {
  if (state === "fetching" && totalBytes !== null) {
    return `${formatSize(receivedBytes)} of ${formatSize(totalBytes)}`;
  }
  const knownBytes = totalBytes ?? receivedBytes;
  return knownBytes > 0 ? formatSize(knownBytes) : "";
}

/** The one thing that can be done with the download as it stands. */
function DownloadRowButton({ download }: DownloadRowProps) {
  const run = (action: Promise<void>) => {
    action.catch((error: unknown) => console.error("The download's button failed.", error));
  };
  if (isDownloadActive(download)) {
    return (
      <IconButton label="Cancel" onClick={() => run(cancelDownload(download.id))}>
        <X />
      </IconButton>
    );
  }
  const { filePath } = download;
  if (download.state === "finished" && filePath !== null) {
    return (
      <IconButton label="Show in its folder" onClick={() => run(showFileInFolder(filePath))}>
        <FolderOpen />
      </IconButton>
    );
  }
  return (
    <IconButton label="Try again" onClick={() => run(retryDownload(download.id))}>
      <RotateCcw />
    </IconButton>
  );
}
