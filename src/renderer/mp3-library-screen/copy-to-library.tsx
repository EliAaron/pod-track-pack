import { useState } from "react";
import { Copy } from "lucide-react";
import { UNKNOWN_MP3_LIBRARY_STATUS, type Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import { OptionSelect } from "@/components/option-select";
import { SelectionBarButton } from "@/components/selection-bar";
import { WithTooltip } from "@/components/with-tooltip";
import { useMp3LibraryOwnAction, useMp3LibraryTransfer } from "@/mp3-library/mp3-library-action";
import { useMp3LibraryId } from "@/mp3-library/mp3-library-id";
import { useDestinationMp3Libraries, useMp3LibraryStatus } from "@/mp3-library/mp3-library-status";
import { NotEnoughRoomDialog } from "@/mp3-library/not-enough-room-dialog";
import { useIsMp3LibraryPageInSight } from "@/mp3-library/shown-mp3-library";
import type { ListedFiles } from "@/mp3-library-lists/listed-files";
import { useMp3LibraryListing } from "@/mp3-library-lists/use-mp3-library-listing";
import { useTickedFilesTransfer } from "@/mp3-library-sync/use-ticked-files-transfer";

/** Props of `CopyToLibrary`. */
interface CopyToLibraryProps {
  /** The MP3 library's list, whose ticked files are copied. */
  files: ListedFiles;
}

/**
 * The button that copies the ticked files to another MP3 library, and where files can be sent to several, a
 * list of them after it. The one that new files are copied to by themselves is chosen first.
 */
export function CopyToLibrary({ files }: CopyToLibraryProps) {
  const libraries = useDestinationMp3Libraries();
  const automaticTargetId = useMp3LibraryStatus(
    (status) => status.automaticCopying.targetLibraryId,
  );
  const [chosenId, setChosenId] = useState<string | null>(null);
  const targetId = chosenId ?? automaticTargetId;
  const target =
    libraries.find(({ id }) => id === targetId) ?? libraries[0] ?? UNKNOWN_MP3_LIBRARY_STATUS;
  const hasChoice = libraries.length > 1;
  return (
    <>
      <CopyButton
        // What is in another library is read anew
        key={target.id}
        label={hasChoice ? "Copy to" : `Copy to ${isolateDirection(target.name)}`}
        files={files}
        target={target}
      />
      {hasChoice && (
        <OptionSelect
          label="Library to copy to"
          value={target.id}
          options={libraries.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={setChosenId}
          size="sm"
        />
      )}
    </>
  );
}

/** Props of `CopyButton`. */
interface CopyButtonProps extends CopyToLibraryProps {
  label: string;
  target: Mp3LibraryStatus;
}

/**
 * Copies the ticked files to a library, after a warning when they take more than its free space. While it
 * can't be pressed, it says why on hover.
 */
function CopyButton({ label, files, target }: CopyButtonProps) {
  const sourceLibraryId = useMp3LibraryId();
  const { reading } = useMp3LibraryListing(target.id, {
    isInSight: useIsMp3LibraryPageInSight(sourceLibraryId),
    isFollowedOutOfSight: false,
  });
  const targetName = isolateDirection(target.name);
  const { hasFilesToCopy, start, roomQuestion } = useTickedFilesTransfer(
    { libraryId: sourceLibraryId, files },
    {
      libraryId: target.id,
      name: targetName,
      freeBytes: target.freeBytes,
      files: { albums: reading?.albums ?? [] },
    },
  );
  const busyWith = useWorkInTheWay(sourceLibraryId, target.id);
  const problem = describeProblem(targetName, {
    isConnected: target.presence === "connected",
    busyWith,
    isRead: reading !== null,
    hasFilesToCopy,
  });
  return (
    <>
      <WithTooltip text={problem ?? undefined}>
        {/* The wrapper takes the mouse while the button itself is disabled */}
        <span>
          <SelectionBarButton
            label={label}
            isDisabled={problem !== null}
            onClick={() => start("copy")}
          >
            <Copy />
          </SelectionBarButton>
        </span>
      </WithTooltip>
      <NotEnoughRoomDialog {...roomQuestion} />
    </>
  );
}

/** What decides whether files can be copied to a library. */
interface CopyFacts {
  isConnected: boolean;
  /** The work that is in the way (see `useWorkInTheWay`). */
  busyWith: string | null;
  isRead: boolean;
  hasFilesToCopy: boolean;
}

/** Says what keeps files from being copied to a library now, in a few words; null when nothing does. */
function describeProblem(
  targetName: string,
  { isConnected, busyWith, isRead, hasFilesToCopy }: CopyFacts,
): string | null {
  if (!isConnected) {
    return `${targetName} not connected`;
  }
  if (busyWith !== null) {
    return busyWith;
  }
  if (!isRead) {
    return `Reading ${targetName}…`;
  }
  return hasFilesToCopy ? null : `Already in ${targetName}`;
}

/** Returns what one of two libraries is busy with, which other files have to wait for; null for nothing. */
function useWorkInTheWay(sourceLibraryId: string, targetLibraryId: string): string | null {
  const ownAction = useMp3LibraryOwnAction(targetLibraryId);
  const sourceTransfer = useMp3LibraryTransfer(sourceLibraryId);
  const targetTransfer = useMp3LibraryTransfer(targetLibraryId);
  return (ownAction ?? sourceTransfer ?? targetTransfer)?.title ?? null;
}
