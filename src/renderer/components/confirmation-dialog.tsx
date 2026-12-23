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

/** Props of `ConfirmationDialog`. */
interface ConfirmationDialogProps {
  isOpen: boolean;
  /** What is asked, e.g. "Delete 2 files (72 MB)?". */
  title: string;
  /** What it leads to, in a sentence or two. */
  description: string;
  /** The button that goes ahead, e.g. "Delete". */
  confirmLabel: string;
  /** True for what takes something away: the button is then red. */
  isDestructive?: boolean;
  /** Called when the dialog closes, whichever way. */
  onClose: () => void;
  /** Called when the user chooses to go ahead. */
  onConfirm: () => void;
}

/** Asks before something is done: Cancel, or go ahead. */
export function ConfirmationDialog({
  isOpen,
  title,
  description,
  confirmLabel,
  isDestructive = false,
  onClose,
  onConfirm,
}: ConfirmationDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(isOpening) => !isOpening && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <Button
            variant={isDestructive ? "destructive" : "default"}
            onClick={() => {
              onClose();
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
