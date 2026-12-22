import { useState } from "react";
import { Trash2 } from "lucide-react";
import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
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
import { formatCount, formatSize } from "@/format/formats";

/** Props of `DeleteFilesButton`. */
interface DeleteFilesButtonProps {
  /** The ticked files: what the button deletes, once confirmed. */
  files: readonly Mp3LibraryFile[];
  /** True while files can't be deleted: a deletion or an organizing runs. */
  isBlocked: boolean;
  /** Called when the user has confirmed the deletion. */
  onDelete: () => void;
}

/**
 * The button that deletes the ticked files from the MP3 library, after a confirmation that says how many they
 * are and what they take. It can be pressed while files are ticked and nothing else is under way.
 */
export function DeleteFilesButton({ files, isBlocked, onDelete }: DeleteFilesButtonProps) {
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
      <DeleteFilesDialog
        isOpen={isAsking}
        files={files}
        onClose={() => setIsAsking(false)}
        onDelete={onDelete}
      />
    </>
  );
}

/** Props of `DeleteFilesDialog`. */
interface DeleteFilesDialogProps {
  isOpen: boolean;
  files: readonly Mp3LibraryFile[];
  /** Called when the dialog closes, whichever way. */
  onClose: () => void;
  /** Called when the user chooses to delete. */
  onDelete: () => void;
}

/** Asks before files are deleted from the MP3 library, which can't be undone. */
function DeleteFilesDialog({ isOpen, files, onClose, onDelete }: DeleteFilesDialogProps) {
  const sizeBytes = files.reduce((sum, file) => sum + file.sizeBytes, 0);
  return (
    <Dialog open={isOpen} onOpenChange={(isOpening) => !isOpening && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Delete {formatCount(files.length, "file")} from the MP3 library?
          </DialogTitle>
          <DialogDescription>
            {files.length === 1 ? "It takes" : "They take"} {formatSize(sizeBytes)} in the MP3
            library. Deleted files can&apos;t be brought back.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Keep</Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={() => {
              onClose();
              onDelete();
            }}
          >
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
