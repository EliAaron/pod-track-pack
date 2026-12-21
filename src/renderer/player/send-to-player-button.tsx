import { useState } from "react";
import { Send } from "lucide-react";
import { isMoreWaitingThanFits } from "@shared/player/player";
import { Button } from "@/components/ui/button";
import { sendWaitingFilesToPlayer } from "@/platform/player";
import { usePlayerStatus } from "./player-status";
import { TooMuchToSendDialog } from "./too-much-to-send-dialog";

/** Props of `SendToPlayerButton`. */
interface SendToPlayerButtonProps {
  /** "xs" for the strip along the window's bottom, "sm" beside a page's name. */
  size: "xs" | "sm";
}

/**
 * The Send to player button: sends the waiting files, after a warning when they take more than the
 * player's free space. It can be pressed while the player is plugged in, files wait, and no sending or
 * organizing runs.
 */
export function SendToPlayerButton({ size }: SendToPlayerButtonProps) {
  const status = usePlayerStatus();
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
        Send to player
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

/** Asks for the sending; how it goes and how it ends show in the player's status. */
function startSending(): void {
  sendWaitingFilesToPlayer().catch((error: unknown) =>
    console.error("Could not send to the player.", error),
  );
}
