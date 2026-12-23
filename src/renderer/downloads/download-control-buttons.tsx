import { Pause, Play, RotateCcw, X } from "lucide-react";
import { isDownloadUnfinished, type Download } from "@shared/downloads/download";
import { IconButton, type IconButtonSize } from "@/components/icon-button";
import {
  cancelDownload,
  continueDownload,
  pauseDownload,
  retryDownload,
} from "@/platform/downloads";
import { runDownloadRequest } from "./run-download-request";

/** Props of `DownloadControlButtons`. */
interface DownloadControlButtonsProps {
  download: Download;
  /** "small" for a list's narrow column; "regular" when not given. */
  size?: IconButtonSize;
}

/**
 * What can be done with a download that hasn't ended: Pause, or Continue once it is paused, or Retry now
 * while it is on hold; and Cancel. Nothing for one that has ended.
 */
export function DownloadControlButtons({ download, size }: DownloadControlButtonsProps) {
  if (!isDownloadUnfinished(download)) {
    return null;
  }
  return (
    <span className="flex items-center gap-0.5">
      <GoOnOrPauseButton download={download} size={size} />
      <IconButton
        label="Cancel"
        size={size}
        onClick={() => runDownloadRequest(cancelDownload(download.id))}
      >
        <X />
      </IconButton>
    </span>
  );
}

/** The button that lets a download go on, or stop for a while, whichever it doesn't do now. */
function GoOnOrPauseButton({ download, size }: DownloadControlButtonsProps) {
  switch (download.state) {
    case "paused":
      return (
        <IconButton
          label="Continue"
          size={size}
          onClick={() => runDownloadRequest(continueDownload(download.id))}
        >
          <Play />
        </IconButton>
      );
    case "held":
      return (
        <IconButton
          label="Retry now"
          size={size}
          onClick={() => runDownloadRequest(retryDownload(download.id))}
        >
          <RotateCcw />
        </IconButton>
      );
    default:
      return (
        <IconButton
          label="Pause"
          size={size}
          onClick={() => runDownloadRequest(pauseDownload(download.id))}
        >
          <Pause />
        </IconButton>
      );
  }
}
