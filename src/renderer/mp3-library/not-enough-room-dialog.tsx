import { ConfirmationDialog } from "@/components/confirmation-dialog";

/** What is done with files that don't all fit, and the button that does it all the same. */
const FILLING_TEXTS = {
  send: {
    consequence: "Files are sent in order until one doesn't fit; the rest stay on this computer.",
    confirmLabel: "Send what fits",
  },
  copy: {
    consequence: "Files are copied in order until one doesn't fit.",
    confirmLabel: "Copy what fits",
  },
  move: {
    consequence: "Files are moved in order until one doesn't fit; the rest stay where they are.",
    confirmLabel: "Move what fits",
  },
} as const;

/** Props of `NotEnoughRoomDialog`. */
interface NotEnoughRoomDialogProps {
  isOpen: boolean;
  /** What is about to be done with the files. */
  filling: keyof typeof FILLING_TEXTS;
  /** How much the files take and how much room there is, in a sentence. */
  shortage: string;
  /** Called when the dialog closes, whichever way. */
  onClose: () => void;
  /** Called when the user chooses to go ahead with what fits. */
  onConfirm: () => void;
}

/** Asks before files go to an MP3 library that take more than its free space: Cancel, or what fits. */
export function NotEnoughRoomDialog({
  isOpen,
  filling,
  shortage,
  onClose,
  onConfirm,
}: NotEnoughRoomDialogProps) {
  const { consequence, confirmLabel } = FILLING_TEXTS[filling];
  return (
    <ConfirmationDialog
      isOpen={isOpen}
      title="Not enough free space"
      description={`${shortage} ${consequence}`}
      confirmLabel={confirmLabel}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}
