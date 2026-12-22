import { Music, TriangleAlert } from "lucide-react";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { formatSize } from "@/format/formats";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { SendToMp3LibraryButton } from "@/mp3-library/send-to-mp3-library-button";
import { DeleteFilesButton } from "./delete-files-button";
import { OrganizeFilesButton } from "./organize-files-button";
import { Mp3LibraryActionPanel } from "./mp3-library-action-panel";
import { Mp3LibraryAlbumList } from "./mp3-library-album-list";
import { useFileDeletion } from "./use-file-deletion";
import { useFileOrganizing } from "./use-file-organizing";
import { useMp3LibraryAlbums } from "./use-mp3-library-albums";
import { useTickedMp3LibraryFiles } from "./use-ticked-mp3-library-files";

/**
 * The MP3 library screen while the MP3 library is connected: where it is and its room, how far a sending
 * to it or an organizing of its files is, what is in it by album, and the buttons that organize the files (so
 * folders and file names match the tags), delete the ticked files, and send the waiting ones.
 */
export function Mp3LibraryContentPage() {
  const { albums, reloadAlbums } = useMp3LibraryAlbums();
  const ticks = useTickedMp3LibraryFiles(albums);
  const deletion = useFileDeletion(reloadAlbums);
  const organizing = useFileOrganizing(reloadAlbums);
  const isSending = useMp3LibraryStatus((status) => status.sending !== null);

  const deleteTickedFiles = () => {
    const relativePaths = ticks.tickedFiles.map((file) => file.relativePath);
    void deletion.deleteFiles(relativePaths).then(ticks.clearTicks);
  };

  return (
    <ScreenPage
      title="MP3 library"
      subtitle={
        <Mp3LibraryHeaderNotes failureReason={deletion.failureReason ?? organizing.failureReason} />
      }
      actions={
        <>
          <OrganizeFilesButton
            fileCount={countFilesToOrganize(albums)}
            isOrganizing={organizing.isOrganizing}
            isBlocked={isSending}
            onOrganize={() => void organizing.organizeFiles()}
          />
          <DeleteFilesButton
            files={ticks.tickedFiles}
            isBlocked={deletion.isDeleting || organizing.isOrganizing}
            onDelete={deleteTickedFiles}
          />
          <SendToMp3LibraryButton size="sm" />
        </>
      }
    >
      <Mp3LibraryActionPanel />
      <Mp3LibraryAlbumsArea
        albums={albums}
        tickedPaths={ticks.tickedPaths}
        leavingPaths={deletion.leavingPaths}
        onFilesTicked={ticks.setFilesTicked}
      />
    </ScreenPage>
  );
}

/** Returns how many files in the MP3 library Organize changes. */
function countFilesToOrganize(albums: readonly Mp3LibraryAlbum[] | null): number {
  return (albums ?? []).reduce(
    (count, album) => count + album.files.filter((file) => file.plannedChanges !== null).length,
    0,
  );
}

/** Props of `Mp3LibraryHeaderNotes`. */
interface Mp3LibraryHeaderNotesProps {
  /** Why the last deletion or organizing left files as they were; null when it didn't. */
  failureReason: string | null;
}

/**
 * The line after the page's name: the MP3 library's folder and its room, e.g. "F:\Podcasts · 5.2 GB free of
 * 7.4 GB", and why the last deletion or organizing left files as they were, when it did.
 */
function Mp3LibraryHeaderNotes({ failureReason }: Mp3LibraryHeaderNotesProps) {
  const folderPath = useMp3LibraryStatus((status) => status.folderPath);
  const freeBytes = useMp3LibraryStatus((status) => status.freeBytes);
  const totalBytes = useMp3LibraryStatus((status) => status.totalBytes);
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span>
        <bdi>{folderPath}</bdi>
        {freeBytes !== null &&
          totalBytes !== null &&
          ` · ${formatSize(freeBytes)} free of ${formatSize(totalBytes)}`}
      </span>
      {failureReason && (
        <span
          role="alert"
          className="flex animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in"
        >
          <TriangleAlert className="size-4 shrink-0" />
          {failureReason}
        </span>
      )}
    </span>
  );
}

/** Props of `Mp3LibraryAlbumsArea`. */
interface Mp3LibraryAlbumsAreaProps {
  /** What is in the MP3 library; null while it isn't read yet. */
  albums: readonly Mp3LibraryAlbum[] | null;
  tickedPaths: ReadonlySet<string>;
  leavingPaths: ReadonlySet<string>;
  onFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
}

/** The page's content: the list of what is in the MP3 library, or a note while there is nothing to list. */
function Mp3LibraryAlbumsArea({
  albums,
  tickedPaths,
  leavingPaths,
  onFilesTicked,
}: Mp3LibraryAlbumsAreaProps) {
  if (albums === null) {
    return <ReadingNote />;
  }
  if (albums.length === 0) {
    return (
      <EmptyNote icon={Music} title="Nothing in the MP3 library yet">
        What is sent to the MP3 library shows here, by album.
      </EmptyNote>
    );
  }
  return (
    <Mp3LibraryAlbumList
      albums={albums}
      tickedPaths={tickedPaths}
      leavingPaths={leavingPaths}
      onFilesTicked={onFilesTicked}
    />
  );
}

/** Says that the MP3 library is being read: it shows only when reading takes longer than a moment. */
function ReadingNote() {
  return (
    <p className="animate-in p-6 text-center text-sm text-muted-foreground delay-[var(--motion-slow)] duration-slow fill-mode-backwards fade-in">
      Reading the MP3 library…
    </p>
  );
}
