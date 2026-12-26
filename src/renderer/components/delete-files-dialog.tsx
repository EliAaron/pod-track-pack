import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { formatCount, formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import { useLastPresent } from "@/hooks/use-last-present";

/** Props of `DeleteFilesDialog`. */
interface DeleteFilesDialogProps {
  /** The files the user is asked about; null while nothing is asked. */
  files: readonly { sizeBytes: number }[] | null;
  /** What becomes of the files, e.g. "This can't be undone.". */
  consequence: string;
  /** The button that goes ahead, where it does more than delete; "Delete" when not given. */
  confirmLabel?: string;
  /** Called when the dialog closes, whichever way. */
  onClose: () => void;
  /** Called when the user chooses to delete. */
  onConfirm: () => void;
}

/** Asks before files are deleted: how many they are, what they take, and what becomes of them. */
export function DeleteFilesDialog({
  files,
  consequence,
  confirmLabel = "Delete",
  onClose,
  onConfirm,
}: DeleteFilesDialogProps) {
  // The question stays as it was while the dialog closes
  const askedFiles = useLastPresent(files) ?? [];
  return (
    <ConfirmationDialog
      isOpen={files !== null}
      title={`Delete ${formatCount(askedFiles.length, "file")} (${formatSize(sumSizes(askedFiles))})?`}
      description={consequence}
      confirmLabel={confirmLabel}
      isDestructive
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}
