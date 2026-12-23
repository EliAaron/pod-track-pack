import { Headphones } from "lucide-react";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { DeleteFilesButton } from "@/components/delete-files-button";
import { toAlbumKey } from "./album-key";
import { FileListSection } from "./file-list-section";
import { OrganizeFilesButton } from "./organize-files-button";
import type { CollapsedAlbums } from "./use-collapsed-albums";
import type { FilesInLibrary } from "./use-files-in-library";

/** Props of `FilesInLibrarySection`. */
interface FilesInLibrarySectionProps {
  files: FilesInLibrary;
  /** The albums of the files to send: each album here says how many will join it. */
  albumsToSend: readonly Mp3LibraryAlbum[];
  collapsedAlbums: CollapsedAlbums;
}

/**
 * What is in the MP3 library, with the buttons that organize its files (so folders and file names match
 * the tags) and delete the ticked ones.
 */
export function FilesInLibrarySection({
  files,
  albumsToSend,
  collapsedAlbums,
}: FilesInLibrarySectionProps) {
  return (
    <FileListSection
      sectionId="inLibrary"
      title="In MP3 library"
      icon={Headphones}
      files={files}
      collapsedAlbums={collapsedAlbums}
      arrivingCounts={
        new Map(albumsToSend.map((album) => [toAlbumKey(album.name), album.files.length]))
      }
      actions={
        <>
          <OrganizeFilesButton
            fileCount={countFilesToOrganize(files.albums)}
            isOrganizing={files.isOrganizing}
            isBlocked={files.isOrganizingBlocked}
            onOrganize={files.organizeFiles}
          />
          <DeleteFilesButton
            files={files.ticks.tickedFiles}
            consequence="Permanently deleted from the MP3 library."
            isBlocked={files.isDeletionBlocked}
            onDelete={files.deleteTickedFiles}
          />
        </>
      }
    />
  );
}

/** Returns how many files in the MP3 library Organize changes. */
function countFilesToOrganize(albums: readonly Mp3LibraryAlbum[]): number {
  return albums.reduce(
    (count, album) => count + album.files.filter((file) => file.plannedChanges !== null).length,
    0,
  );
}
