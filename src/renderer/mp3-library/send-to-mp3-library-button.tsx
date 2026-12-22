import { useState } from "react";
import { Send } from "lucide-react";
import { isMoreWaitingThanFits } from "@shared/mp3-library/mp3-library";
import { Button } from "@/components/ui/button";
import { sendWaitingFilesToMp3Library } from "@/platform/mp3-library";
import { useMp3LibraryStatus } from "./mp3-library-status";
import { TooMuchToSendDialog } from "./too-much-to-send-dialog";

/** Props of `SendToMp3LibraryButton`. */
interface SendToMp3LibraryButtonProps {
  /** "xs" for the strip along the window's bottom, "sm" beside a page's name. */
  size: "xs" | "sm";
}

/**
 * The Send to MP3 library button: sends the waiting files, after a warning when they take more than the
 * MP3 library's free space. It can be pressed while the MP3 library is connected, files wait, and no
 * sending or organizing runs.
 */
export function SendToMp3LibraryButton({ size }: SendToMp3LibraryButtonProps) {
  const status = useMp3LibraryStatus();
  const [isAskingAboutRoom, setIsAskingAboutRoom] = useState(false);
  const canSend =
    status.folderPath !== null &&
    status.waitingFiles.count > 0 &&
    status.sending === null &&
    status.organizing === null;

  const handleClick = () => {
    if (isMoreWaitingThanFits(status)) {
      setIsAskingAboutRoom(true);
    } else {
      startSending();
    }
  };

  return (
    <>
      <Button variant="secondary" size={size} disabled={!canSend} onClick={handleClick}>
        <Send />
        Send to MP3 library
      </Button>
      <TooMuchToSendDialog
        isOpen={isAskingAboutRoom}
        waitingBytes={status.waitingFiles.sizeBytes}
        freeBytes={status.freeBytes ?? 0}
        onClose={() => setIsAskingAboutRoom(false)}
        onSend={startSending}
      />
    </>
  );
}

/** Asks for the sending; how it goes and how it ends show in the MP3 library's status. */
function startSending(): void {
  sendWaitingFilesToMp3Library().catch((error: unknown) =>
    console.error("Could not send to the MP3 library.", error),
  );
}
