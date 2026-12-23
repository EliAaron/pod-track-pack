import { useState } from "react";
import { Trash2 } from "lucide-react";
import { ConfirmationDialog } from "@/components/confirmation-dialog";
import { Button } from "@/components/ui/button";
import { formatCount, formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";

/** Props of `DeleteFilesButton`. */
interface DeleteFilesButtonProps {
  /** The ticked files: what the button deletes, once confirmed. */
  files: readonly { sizeBytes: number }[];
  /** What becomes of the files, for the confirmation, e.g. "This can't be undone.". */
  consequence: string;
  /** True while files can't be deleted (e.g. another deletion runs). */
  isBlocked?: boolean;
  /** Called when the user has confirmed the deletion. */
  onDelete: () => void;
}

/**
 * The button that deletes a list's ticked files, after a confirmation that says how many they are, what
 * they take, and what becomes of them. It can be pressed while files are ticked and nothing is in the way.
 */
export function DeleteFilesButton({
  files,
  consequence,
  isBlocked = false,
  onDelete,
}: DeleteFilesButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        disabled={files.length === 0 || isBlocked}
        onClick={() => setIsAsking(true)}
      >
        <Trash2 />
        {files.length === 0 ? "Delete" : `Delete ${formatCount(files.length, "file")}`}
      </Button>
      <ConfirmationDialog
        isOpen={isAsking}
        title={`Delete ${formatCount(files.length, "file")} (${formatSize(sumSizes(files))})?`}
        description={consequence}
        confirmLabel="Delete"
        isDestructive
        onClose={() => setIsAsking(false)}
        onConfirm={onDelete}
      />
    </>
  );
}
