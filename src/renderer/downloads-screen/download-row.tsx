import {
  AudioLines,
  FileMusic,
  FolderOpen,
  RotateCcw,
  Video,
  X,
  type LucideIcon,
} from "lucide-react";
import { isDownloadActive, type Download, type DownloadForm } from "@shared/downloads/download";
import { IconButton } from "@/components/icon-button";
import { DownloadStateNote } from "@/downloads/download-state-note";
import { EpisodeTitle } from "@/episodes/episode-cells";
import { formatSize, formatSpeed } from "@/format/formats";
import { cancelDownload, retryDownload } from "@/platform/downloads";
import { showFileInFolder } from "@/platform/folders";

/** Props of the row and its parts. */
interface DownloadRowProps {
  download: Download;
}

/**
 * One download: its title and album, how far it is with its times, its size and speed, and its buttons
 * (Cancel while it waits or runs, Try again once it failed or was cancelled, both while it is held, Show
 * in folder once finished). A failed or held one shows why.
 */
export function DownloadRow({ download }: DownloadRowProps) {
  return (
    <li className="grid animate-in grid-cols-[minmax(0,1fr)_13rem_7rem_auto] items-center gap-x-4 border-t border-white/5 px-3 py-2 text-sm duration-standard fade-in first:border-t-0">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <DownloadFormIcon download={download} />
          <EpisodeTitle title={download.title} />
        </span>
        <span dir="auto" className="truncate text-xs text-muted-foreground">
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

/** The icons of the files saved for themselves, not for the MP3 library, by their forms. */
const OWN_FILE_ICONS: Partial<Record<DownloadForm, LucideIcon>> = {
  mp3File: FileMusic,
  originalAudio: AudioLines,
  video: Video,
};

/** Marks a file saved for itself (an audio file, a video); a file for the MP3 library has no mark. */
function DownloadFormIcon({ download }: DownloadRowProps) {
  const Icon = OWN_FILE_ICONS[download.form];
  return Icon && <Icon aria-hidden className="size-3.5 shrink-0 text-sky-200" />;
}

/** Writes what a download is saved as, e.g. the album for the MP3 library, or "Video file, 720p". */
function describeSavedAs({ form, albumName, qualityLabel }: Download): string {
  switch (form) {
    case "sound":
      return albumName;
    case "mp3File":
      return albumName === "" ? "MP3 file" : `MP3 file, album ${albumName}`;
    case "originalAudio":
      return `Audio file, ${qualityLabel ?? "as the source has it"}`;
    case "video":
      return `Video file, ${qualityLabel ?? ""}`;
  }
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

/** Writes how much of a download has arrived, e.g. "12 MB of 72 MB"; its whole size once it is here. */
function describeSize({ state, receivedBytes, totalBytes }: Download): string {
  if (state === "fetching" && totalBytes !== null) {
    return `${formatSize(receivedBytes)} of ${formatSize(totalBytes)}`;
  }
  const knownBytes = totalBytes ?? receivedBytes;
  return knownBytes > 0 ? formatSize(knownBytes) : "";
}

/** What can be done with the download as it stands. */
function DownloadRowButtons({ download }: DownloadRowProps) {
  const run = (action: Promise<void>) => {
    action.catch((error: unknown) => console.error("The download's button failed.", error));
  };
  const cancelButton = (
    <IconButton label="Cancel" onClick={() => run(cancelDownload(download.id))}>
      <X />
    </IconButton>
  );
  const createTryAgainButton = (label: string) => (
    <IconButton label={label} onClick={() => run(retryDownload(download.id))}>
      <RotateCcw />
    </IconButton>
  );
  if (isDownloadActive(download)) {
    return cancelButton;
  }
  if (download.state === "held") {
    return (
      <span className="flex items-center gap-1">
        {createTryAgainButton("Try again now")}
        {cancelButton}
      </span>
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
  return createTryAgainButton("Try again");
}
