import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatSize } from "@/format/formats";

/** Props of `TooMuchToSendDialog`. */
interface TooMuchToSendDialogProps {
  isOpen: boolean;
  /** How much the waiting files take together. */
  waitingBytes: number;
  /** The MP3 library's free space. */
  freeBytes: number;
  /** Called when the dialog closes, whichever way. */
  onClose: () => void;
  /** Called when the user chooses to send what fits. */
  onSend: () => void;
}

/**
 * Warns before sending more than fits in the MP3 library, and asks: send what fits (in order, up to the first
 * file that doesn't), or leave it.
 */
export function TooMuchToSendDialog({
  isOpen,
  waitingBytes,
  freeBytes,
  onClose,
  onSend,
}: TooMuchToSendDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(isOpening) => !isOpening && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>More than fits in the MP3 library</DialogTitle>
          <DialogDescription>
            The waiting files take {formatSize(waitingBytes)}, and the MP3 library has{" "}
            {formatSize(freeBytes)} free. Files are sent in order, up to the first one that
            doesn&apos;t fit; the rest keep waiting on the computer.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Don&apos;t send</Button>
          </DialogClose>
          <Button
            onClick={() => {
              onClose();
              onSend();
            }}
          >
            Send what fits
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
