import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import type { LibrarySyncRequest } from "@shared/mp3-library-sync/mp3-library-sync-ipc";
import type { SyncChoices } from "@shared/mp3-library-sync/sync-plan";
import { DeleteFilesDialog } from "@/components/delete-files-dialog";
import { GuardedButton } from "@/components/guarded-button";
import { useLastPresent } from "@/hooks/use-last-present";
import { NotEnoughRoomDialog } from "@/mp3-library/not-enough-room-dialog";
import type { ListedFile } from "@/mp3-library-lists/listed-file";
import { syncMp3Libraries } from "@/platform/mp3-library-sync";
import { describeSyncDeletions, describeSyncShortage } from "./sync-descriptions";
import type { LibrarySync } from "./use-library-sync";

/** A Sync the user is asked about before it runs: exactly the one they saw then. */
interface AskedSync {
  request: LibrarySyncRequest;
  /** The files it deletes, in both libraries. */
  deletedFiles: readonly ListedFile[];
  /** From where it deletes them. */
  deletions: string;
  /** Where room is missing for what it copies (see `describeSyncShortage`); empty where it all fits. */
  shortage: string;
}

/** Props of `SyncButton`. */
interface SyncButtonProps {
  sync: LibrarySync;
  choices: SyncChoices;
}

/**
 * The button that runs the Sync as the lists' marks show it. It asks first where files are deleted, or where
 * not all of them fit. While it can't be pressed, it says why on hover.
 */
export function SyncButton({ sync, choices }: SyncButtonProps) {
  const [askedSync, setAskedSync] = useState<AskedSync | null>(null);
  // What is asked stays as it was while its dialog closes
  const shownSync = useLastPresent(askedSync);
  const isDeleting = (asked: AskedSync | null) => (asked?.deletedFiles.length ?? 0) > 0;

  const askOrRun = () => {
    const asked = describeAskedSync(sync, choices);
    if (isDeleting(asked) || asked.shortage !== "") {
      setAskedSync(asked);
    } else {
      runSync(asked.request);
    }
  };
  const answers = {
    onClose: () => setAskedSync(null),
    onConfirm: () => {
      if (askedSync) {
        runSync(askedSync.request);
      }
    },
  };

  return (
    <>
      <GuardedButton size="sm" problem={findProblem(sync)} onClick={askOrRun}>
        <ArrowLeftRight />
        Sync
      </GuardedButton>
      <DeleteFilesDialog
        files={isDeleting(askedSync) ? (askedSync?.deletedFiles ?? null) : null}
        consequence={writeDeletionConsequence(shownSync)}
        confirmLabel="Sync"
        {...answers}
      />
      <NotEnoughRoomDialog
        isOpen={askedSync !== null && !isDeleting(askedSync)}
        filling="copy"
        shortage={`The files take more than the free space in ${shownSync?.shortage ?? ""}.`}
        {...answers}
      />
    </>
  );
}

/** Says what keeps the Sync from running now, in a few words; null when nothing does. */
function findProblem({ unclearReason, busyAction, plan }: LibrarySync): string | null {
  const isNothingToSync = plan.left.size === 0 && plan.right.size === 0;
  return unclearReason ?? busyAction?.title ?? (isNothingToSync ? "Nothing to sync" : null);
}

function describeAskedSync(
  sync: LibrarySync,
  { direction, scope, areDeletionsSynced }: SyncChoices,
): AskedSync {
  const { left, right, plan } = sync;
  return {
    request: {
      leftLibraryId: left.libraryId,
      rightLibraryId: right.libraryId,
      choices: { direction, scope, areDeletionsSynced },
      shownPlan: plan,
    },
    deletedFiles: [...left.work.deletedFiles, ...right.work.deletedFiles],
    deletions: describeSyncDeletions(sync),
    shortage: describeSyncShortage(sync),
  };
}

/** Writes what becomes of the deleted files, and where room is missing for the copied ones all the same. */
function writeDeletionConsequence(asked: AskedSync | null): string {
  if (asked === null) {
    return "";
  }
  return asked.shortage === ""
    ? asked.deletions
    : `${asked.deletions} Not enough free space for all copies in ${asked.shortage}.`;
}

function runSync(request: LibrarySyncRequest): void {
  // How it goes and what it couldn't do show in the status of both libraries
  syncMp3Libraries(request).catch((error: unknown) =>
    console.error("Could not sync the MP3 libraries.", error),
  );
}
