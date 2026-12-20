import { Music, TriangleAlert } from "lucide-react";
import type { PlayerAlbum } from "@shared/player/player";
import { EmptyNote } from "@/components/empty-note";
import { ScreenPage } from "@/components/screen-page";
import { formatSize } from "@/format/formats";
import { usePlayerStatus } from "@/player/player-status";
import { SendToPlayerButton } from "@/player/send-to-player-button";
import { DeleteFilesButton } from "./delete-files-button";
import { PlayerAlbumList } from "./player-album-list";
import { useFileDeletion } from "./use-file-deletion";
import { usePlayerAlbums } from "./use-player-albums";
import { useTickedPlayerFiles } from "./use-ticked-player-files";

/**
 * The Player screen while the player is plugged in: where it is and its room, what is on it by album, and
 * the buttons that delete the ticked files from it and send the waiting ones to it.
 */
export function PlayerContentPage() {
  const { albums, reloadAlbums } = usePlayerAlbums();
  const ticks = useTickedPlayerFiles(albums);
  const deletion = useFileDeletion(reloadAlbums);

  const deleteTickedFiles = () => {
    const relativePaths = ticks.tickedFiles.map((file) => file.relativePath);
    void deletion.deleteFiles(relativePaths).then(ticks.clearTicks);
  };

  return (
    <ScreenPage
      title="Player"
      subtitle={<PlayerHeaderNotes deletionFailureReason={deletion.failureReason} />}
      actions={
        <>
          <DeleteFilesButton
            files={ticks.tickedFiles}
            isDeleting={deletion.isDeleting}
            onDelete={deleteTickedFiles}
          />
          <SendToPlayerButton size="sm" />
        </>
      }
    >
      <PlayerAlbumsArea
        albums={albums}
        tickedPaths={ticks.tickedPaths}
        leavingPaths={deletion.leavingPaths}
        onFilesTicked={ticks.setFilesTicked}
      />
    </ScreenPage>
  );
}

/** Props of `PlayerHeaderNotes`. */
interface PlayerHeaderNotesProps {
  /** Why the last deletion left files on the player; null when it didn't. */
  deletionFailureReason: string | null;
}

/**
 * The line after the page's name: the player's folder and its room, e.g. "F:\Podcasts · 5.2 GB free of
 * 7.4 GB", and why the last deletion left files behind, when it did.
 */
function PlayerHeaderNotes({ deletionFailureReason }: PlayerHeaderNotesProps) {
  const folderPath = usePlayerStatus((status) => status.folderPath);
  const freeBytes = usePlayerStatus((status) => status.freeBytes);
  const totalBytes = usePlayerStatus((status) => status.totalBytes);
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span>
        <bdi>{folderPath}</bdi>
        {freeBytes !== null &&
          totalBytes !== null &&
          ` · ${formatSize(freeBytes)} free of ${formatSize(totalBytes)}`}
      </span>
      {deletionFailureReason && (
        <span
          role="alert"
          className="flex animate-in items-center gap-1.5 text-amber-300 duration-standard fade-in"
        >
          <TriangleAlert className="size-4 shrink-0" />
          {deletionFailureReason}
        </span>
      )}
    </span>
  );
}

/** Props of `PlayerAlbumsArea`. */
interface PlayerAlbumsAreaProps {
  /** What is on the player; null while it isn't read yet. */
  albums: readonly PlayerAlbum[] | null;
  tickedPaths: ReadonlySet<string>;
  leavingPaths: ReadonlySet<string>;
  onFilesTicked: (relativePaths: readonly string[], isTicked: boolean) => void;
}

/** The page's content: the list of what is on the player, or a note while there is nothing to list. */
function PlayerAlbumsArea({
  albums,
  tickedPaths,
  leavingPaths,
  onFilesTicked,
}: PlayerAlbumsAreaProps) {
  if (albums === null) {
    return <ReadingNote />;
  }
  if (albums.length === 0) {
    return (
      <EmptyNote icon={Music} title="Nothing on the player yet">
        What is sent to the player shows here, by album.
      </EmptyNote>
    );
  }
  return (
    <PlayerAlbumList
      albums={albums}
      tickedPaths={tickedPaths}
      leavingPaths={leavingPaths}
      onFilesTicked={onFilesTicked}
    />
  );
}

/** Says that the player is being read: it shows only when reading takes longer than a moment. */
function ReadingNote() {
  return (
    <p className="animate-in p-6 text-center text-sm text-muted-foreground delay-[var(--motion-slow)] duration-slow fill-mode-backwards fade-in">
      Reading the player…
    </p>
  );
}
