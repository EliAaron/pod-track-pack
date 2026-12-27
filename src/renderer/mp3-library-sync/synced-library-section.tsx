import { useCallback } from "react";
import { cn } from "cn";
import type { OfBothLibraries } from "@shared/mp3-library-sync/sync-plan";
import { Mp3LibraryIdContext } from "@/mp3-library/mp3-library-id";
import { MP3_LIBRARY_KIND_LOOKS } from "@/mp3-library/mp3-library-kind-looks";
import { useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { FileListSection } from "@/mp3-library-lists/file-list-section";
import type { FileRowState } from "@/mp3-library-lists/file-row-state";
import { LibraryPlaceNote } from "@/mp3-library-lists/library-place-note";
import { useIsNarrowList } from "@/mp3-library-lists/list-width";
import { useToSendCounts } from "@/mp3-library-lists/use-to-send-counts";
import { MemoizedSyncedFileRow } from "./synced-file-row";
import { TransferButtons } from "./transfer-buttons";
import type { LibrarySync } from "./use-library-sync";

/** Props of `SyncedLibrarySection`. */
interface SyncedLibrarySectionProps {
  sync: LibrarySync;
  /** Which of the two libraries it shows. */
  side: keyof OfBothLibraries<unknown>;
}

/**
 * What is in one of the Sync page's MP3 libraries, or in its place why there is nothing to show. Lists one
 * above the other (see `SyncedLists`) keep room for a few rows each.
 */
export function SyncedLibrarySection({ sync, side }: SyncedLibrarySectionProps) {
  const { libraryId, files, isRead, isWhole, readAgain } = sync[side];
  const isBesideOther = useIsNarrowList();
  return (
    <Mp3LibraryIdContext value={libraryId}>
      <div className={cn("flex min-w-0 flex-1 flex-col", isBesideOther ? "min-h-0" : "min-h-44")}>
        {files.albums.length > 0 ? (
          <SyncedFileList sync={sync} side={side} />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-lg border border-white/10">
            <LibraryPlaceNote
              isRead={isRead}
              isWhole={isWhole}
              onReadAgain={readAgain}
              isCompact={false}
            />
          </div>
        )}
      </div>
    </Mp3LibraryIdContext>
  );
}

/**
 * The files of one of the two libraries, each with what a Sync does with it, and while files are ticked the
 * buttons that copy or move them to the other library.
 */
function SyncedFileList({ sync, side }: SyncedLibrarySectionProps) {
  const otherSide = side === "left" ? "right" : "left";
  const library = sync[side];
  const libraryName = useMp3LibraryStatus((status) => status.name);
  const kindId = useMp3LibraryStatus((status) => status.kindId);
  const toSendCounts = useToSendCounts();
  const { actions } = library;
  const renderFileRow = useCallback(
    (row: FileRowState) => (
      <MemoizedSyncedFileRow {...row} action={actions.get(row.file.relativePath)} side={side} />
    ),
    [actions, side],
  );
  return (
    <FileListSection
      title="In"
      libraryName={libraryName}
      icon={MP3_LIBRARY_KIND_LOOKS[kindId].icon}
      files={library.files}
      height="rest"
      toSendCounts={toSendCounts}
      selectionActions={
        <TransferButtons
          source={library}
          target={sync[otherSide]}
          targetSide={otherSide}
          isBlocked={sync.unclearReason !== null || sync.busyAction !== null}
        />
      }
      renderFileRow={renderFileRow}
    />
  );
}
