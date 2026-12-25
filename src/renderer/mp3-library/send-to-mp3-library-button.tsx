import { useState } from "react";
import { Send } from "lucide-react";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { WithTooltip } from "@/components/with-tooltip";
import { formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import { sendFilesToMp3Library } from "@/platform/mp3-library";
import { canSendToMp3Library } from "./can-send-to-mp3-library";
import { useMp3LibraryStatus } from "./mp3-library-status";

/** Props of `SendToMp3LibraryButton`. */
interface SendToMp3LibraryButtonProps {
  /** The button's text, e.g. "Send to MP3 library". */
  label: string;
  /** False shows the icon alone, with the text as its tooltip. */
  showsLabel?: boolean;
  /** The waiting files it sends, by their paths below the waiting folder; all of them when not given. */
  relativePaths?: readonly string[];
  /** "xs" for the strip along the window's bottom, "sm" in a page. */
  size: "xs" | "sm";
  /** "ghost" for a quiet button among others in a bar; "secondary" when not given. */
  variant?: "secondary" | "ghost";
}

/**
 * The button that sends waiting files to the MP3 library now, after a warning when they take more than
 * its free space. It can be pressed while it has files to send and the MP3 library can take them (see
 * `canSendToMp3Library`).
 */
export function SendToMp3LibraryButton({
  label,
  showsLabel = true,
  relativePaths,
  size,
  variant = "secondary",
}: SendToMp3LibraryButtonProps) {
  const status = useMp3LibraryStatus();
  const [isAskingAboutRoom, setIsAskingAboutRoom] = useState(false);
  const waitingFiles = status.waitingFiles.albums.flatMap((album) => album.files);
  const sentFiles = relativePaths
    ? waitingFiles.filter((file) => relativePaths.includes(file.relativePath))
    : waitingFiles;
  const sizeBytes = sumSizes(sentFiles);
  const freeBytes = status.freeBytes ?? Infinity;

  const send = () => {
    // How it goes and how it ends show in the MP3 library's status
    sendFilesToMp3Library(relativePaths ? [...relativePaths] : null).catch((error: unknown) =>
      console.error("Could not send to the MP3 library.", error),
    );
  };

  return (
    <>
      <WithTooltip text={showsLabel ? undefined : label}>
        <Button
          variant={variant}
          size={showsLabel ? size : `icon-${size}`}
          aria-label={showsLabel ? undefined : label}
          disabled={sentFiles.length === 0 || !canSendToMp3Library(status)}
          onClick={() => (sizeBytes > freeBytes ? setIsAskingAboutRoom(true) : send())}
        >
          <Send />
          {showsLabel && label}
        </Button>
      </WithTooltip>
      <ConfirmationDialog
        isOpen={isAskingAboutRoom}
        title="Not enough free space"
        description={`The files take ${formatSize(sizeBytes)}, and the MP3 library has ${formatSize(freeBytes)} free. Files are sent in order until one doesn't fit; the rest stay on this computer.`}
        confirmLabel="Send what fits"
        onClose={() => setIsAskingAboutRoom(false)}
        onConfirm={send}
      />
    </>
  );
}
