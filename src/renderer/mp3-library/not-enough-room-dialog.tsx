import { ConfirmationDialog } from "@/components/confirmation-dialog";

/** Props of `NotEnoughRoomDialog`. */
interface NotEnoughRoomDialogProps {
  isOpen: boolean;
  /** How much the files take and how much room there is, in a sentence. */
  shortage: string;
  /** Called when the dialog closes, whichever way. */
  onClose: () => void;
  /** Called when the user chooses to send what fits. */
  onConfirm: () => void;
}

/** Asks before files are sent that take more than the free space: Cancel, or send what fits. */
export function NotEnoughRoomDialog({
  isOpen,
  shortage,
  onClose,
  onConfirm,
}: NotEnoughRoomDialogProps) {
  return (
    <ConfirmationDialog
      isOpen={isOpen}
      title="Not enough free space"
      description={`${shortage} Files are sent in order until one doesn't fit; the rest stay on this computer.`}
      confirmLabel="Send what fits"
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}
