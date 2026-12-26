import { DeleteFilesDialog } from "@/components/delete-files-dialog";
import type { DeletionQuestion } from "@/hooks/use-deletion-question";
import { useLastPresent } from "@/hooks/use-last-present";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useMp3Libraries } from "@/mp3-library/mp3-library-status";
import type { ListedFile } from "@/mp3-library-lists/listed-file";
import { describeWaitingFilesDeletion } from "./waiting-files-deletion";

/** Props of `DeleteWaitingFilesDialog`. */
interface DeleteWaitingFilesDialogProps {
  deletion: DeletionQuestion<ListedFile>;
}

/**
 * Asks before files are deleted from the MP3 library's To send list, and says what becomes of them: they
 * go to the Recycle Bin, unless another library still gets them.
 */
export function DeleteWaitingFilesDialog({ deletion }: DeleteWaitingFilesDialogProps) {
  const libraryId = useMp3LibraryId();
  const otherLibraries = useMp3Libraries().filter(({ id }) => id !== libraryId);
  // What is said stays as it was while the dialog closes
  const askedFiles = useLastPresent(deletion.askedEntries) ?? [];
  return (
    <DeleteFilesDialog
      files={deletion.askedEntries}
      consequence={describeWaitingFilesDeletion(askedFiles, otherLibraries)}
      onClose={deletion.close}
      onConfirm={deletion.confirm}
    />
  );
}
