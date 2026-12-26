import { useCallback } from "react";
import { Headphones, Trash2 } from "lucide-react";
import { DeleteFilesDialog } from "@/components/delete-files-dialog";
import { SelectionBarButton } from "@/components/selection-bar";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { FileListSection } from "@/mp3-library-lists/file-list-section";
import type { FileRowState } from "@/mp3-library-lists/file-row-state";
import { useHasRoomForButtonWords } from "@/mp3-library-lists/list-width";
import type { ListedAlbum } from "@/mp3-library-lists/listed-file";
import { useToSendCounts } from "@/mp3-library-lists/use-to-send-counts";
import { MemoizedLibraryFileRow } from "./library-file-row";
import { OrganizeFilesButton } from "./organize-files-button";
import type { FilesInLibrary } from "./use-files-in-library";

/** Props of `FilesInLibrarySection`. */
interface FilesInLibrarySectionProps {
  files: FilesInLibrary;
}

/**
 * What is in the MP3 library, in the height the screen's other parts leave, with the button that organizes
 * its files (so folders and file names match the tags), or Delete while files are ticked, and Delete for
 * every file on its row. Each album says how many of the waiting files will join it.
 */
export function FilesInLibrarySection({ files }: FilesInLibrarySectionProps) {
  const libraryName = useMp3LibraryStatus((status) => status.name);
  const toSendCounts = useToSendCounts();
  const showsLabels = useHasRoomForButtonWords();
  const { askToDelete, isDeletionBlocked } = files;
  const renderFileRow = useCallback(
    (row: FileRowState) => (
      <MemoizedLibraryFileRow
        {...row}
        askToDelete={askToDelete}
        isDeletionBlocked={isDeletionBlocked}
      />
    ),
    [askToDelete, isDeletionBlocked],
  );
  return (
    <>
      <FileListSection
        title="In"
        libraryName={libraryName}
        icon={Headphones}
        files={files}
        height="rest"
        toSendCounts={toSendCounts}
        actions={
          <OrganizeFilesButton
            fileCount={countFilesToOrganize(files.albums)}
            isOrganizing={files.isOrganizing}
            isBlocked={files.isOrganizingBlocked}
            onOrganize={files.organizeFiles}
          />
        }
        renderFileRow={renderFileRow}
        selectionActions={
          <SelectionBarButton
            label="Delete"
            showsLabel={showsLabels}
            isDisabled={isDeletionBlocked}
            onClick={() => askToDelete(files.ticks.tickedFiles)}
          >
            <Trash2 />
          </SelectionBarButton>
        }
      />
      <DeleteFilesDialog
        files={files.deletion.askedEntries}
        consequence="Permanently deleted from the MP3 library."
        onClose={files.deletion.close}
        onConfirm={files.deletion.confirm}
      />
    </>
  );
}

/** Returns how many files in the MP3 library Organize changes. */
function countFilesToOrganize(albums: readonly ListedAlbum[]): number {
  return albums.reduce(
    (count, album) => count + album.files.filter((file) => file.plannedChanges !== null).length,
    0,
  );
}
