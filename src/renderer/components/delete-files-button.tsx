import { useState } from "react";
import { Trash2 } from "lucide-react";
import { DeleteFilesDialog } from "@/components/delete-files-dialog";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/format/formats";

/** Props of `DeleteFilesButton`. */
interface DeleteFilesButtonProps {
  /** The ticked files: what the button deletes, once confirmed. */
  files: readonly { sizeBytes: number }[];
  /** What becomes of the files, for the confirmation, e.g. "This can't be undone.". */
  consequence: string;
  /** Called when the user has confirmed the deletion. */
  onDelete: () => void;
}

/**
 * The button that deletes a list's ticked files, after a confirmation (see `DeleteFilesDialog`). It can be
 * pressed while files are ticked.
 */
export function DeleteFilesButton({ files, consequence, onDelete }: DeleteFilesButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        disabled={files.length === 0}
        onClick={() => setIsAsking(true)}
      >
        <Trash2 />
        {files.length === 0 ? "Delete" : `Delete ${formatCount(files.length, "file")}`}
      </Button>
      <DeleteFilesDialog
        files={isAsking ? files : null}
        consequence={consequence}
        onClose={() => setIsAsking(false)}
        onConfirm={onDelete}
      />
    </>
  );
}
