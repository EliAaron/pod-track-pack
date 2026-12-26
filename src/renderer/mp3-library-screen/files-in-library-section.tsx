import { Headphones, Trash2 } from "lucide-react";
import { toAlbumKey } from "@shared/mp3-library/album-key";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import { DeleteFilesDialog } from "@/components/delete-files-dialog";
import { SelectionBarButton } from "@/components/selection-bar";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { FileListSection } from "./file-list-section";
import { useHasRoomForButtonWords } from "./list-width";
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
  const waitingAlbums = useMp3LibraryStatus((status) => status.waitingFiles.albums);
  const showsLabels = useHasRoomForButtonWords();
  return (
    <>
      <FileListSection
        sectionId="inLibrary"
        title={`In ${isolateDirection(libraryName)}`}
        icon={Headphones}
        files={files}
        height="rest"
        toSendCounts={
          new Map(waitingAlbums.map((album) => [toAlbumKey(album.name), album.files.length]))
        }
        actions={
          <OrganizeFilesButton
            fileCount={countFilesToOrganize(files.albums)}
            isOrganizing={files.isOrganizing}
            isBlocked={files.isOrganizingBlocked}
            onOrganize={files.organizeFiles}
          />
        }
        selectionActions={
          <SelectionBarButton
            label="Delete"
            showsLabel={showsLabels}
            isDisabled={files.isDeletionBlocked}
            onClick={() => files.askToDelete(files.ticks.tickedFiles)}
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
function countFilesToOrganize(albums: readonly Mp3LibraryAlbum[]): number {
  return albums.reduce(
    (count, album) => count + album.files.filter((file) => file.plannedChanges !== null).length,
    0,
  );
}
