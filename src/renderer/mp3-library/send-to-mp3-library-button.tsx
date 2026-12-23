import { useState } from "react";
import { Send } from "lucide-react";
import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { formatSize } from "@/format/formats";
import { sendWaitingFilesToMp3Library } from "@/platform/mp3-library";
import { useMp3LibraryStatus } from "./mp3-library-status";

/** Props of `SendToMp3LibraryButton`. */
interface SendToMp3LibraryButtonProps {
  /** The button's text, e.g. "Send to MP3 library". */
  label: string;
  /** The waiting files to send; all of them when not given. */
  files?: readonly Mp3LibraryFile[];
  /** "xs" for the strip along the window's bottom, "sm" in a page. */
  size: "xs" | "sm";
}

/**
 * The button that sends waiting files to the MP3 library, after a warning when they take more than its
 * free space. It can be pressed while the MP3 library is connected, files wait, and no sending or
 * organizing runs.
 */
export function SendToMp3LibraryButton({ label, files, size }: SendToMp3LibraryButtonProps) {
  const status = useMp3LibraryStatus();
  const [isAskingAboutRoom, setIsAskingAboutRoom] = useState(false);
  const sizeBytes =
    files?.reduce((sum, file) => sum + file.sizeBytes, 0) ?? status.waitingFiles.sizeBytes;
  const freeBytes = status.freeBytes ?? Infinity;
  const canSend =
    status.folderPath !== null &&
    status.waitingFiles.count > 0 &&
    status.sending === null &&
    status.organizing === null;

  const send = () => {
    const relativePaths = files?.map((file) => file.relativePath) ?? null;
    // How it goes and how it ends show in the MP3 library's status
    sendWaitingFilesToMp3Library(relativePaths).catch((error: unknown) =>
      console.error("Could not send to the MP3 library.", error),
    );
  };

  return (
    <>
      <Button
        variant="secondary"
        size={size}
        disabled={!canSend}
        onClick={() => (sizeBytes > freeBytes ? setIsAskingAboutRoom(true) : send())}
      >
        <Send />
        {label}
      </Button>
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
