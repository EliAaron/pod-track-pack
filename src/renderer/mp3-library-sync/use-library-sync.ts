import { useMemo } from "react";
import { listCommonAlbumKeys } from "@shared/mp3-library/library-destinations";
import {
  planSync,
  type OfBothLibraries,
  type SyncActions,
  type SyncChoices,
  type SyncPlan,
} from "@shared/mp3-library-sync/sync-plan";
import { useDestinationChoices } from "@/mp3-library/destination-choices";
import {
  useMp3LibraryOwnAction,
  useMp3LibraryTransfer,
  type Mp3LibraryAction,
} from "@/mp3-library/mp3-library-action";
import { useMp3LibraryStatusOf } from "@/mp3-library/mp3-library-status";
import { findMissingBytes, listSyncWork, type SyncWork } from "./sync-work";
import type { SyncedPair } from "./synced-pair";
import { useSyncedLibrary, type ShownLibrary } from "./use-synced-library";

const NO_ACTIONS: SyncActions = new Map();

const NO_PLAN: SyncPlan = { left: NO_ACTIONS, right: NO_ACTIONS };

/** One of the two MP3 libraries on the Sync page, with what a Sync does there. */
export interface SyncSide extends ShownLibrary {
  /** What a Sync does with its files, by their paths. */
  actions: SyncActions;
  work: SyncWork;
  /** How much room is missing in it for the files that a Sync copies there; 0 when they fit. */
  missingBytes: number;
}

/** A Sync of two MP3 libraries as its page shows it. */
export interface LibrarySync extends OfBothLibraries<SyncSide> {
  /** What a Sync does now; nothing while that can't be told. */
  plan: SyncPlan;
  /** Why it can't be told what there is to sync, e.g. "Backup not connected"; null when it can. */
  unclearReason: string | null;
  /** What one of the libraries is busy with; null while with nothing. */
  busyAction: Mp3LibraryAction | null;
  /** The copying between one of the libraries and another that is in progress; null while none is. */
  transfer: Mp3LibraryAction | null;
  /** What the last copying between the two couldn't do, in plain words; null when it did all. */
  failureReason: string | null;
}

/** Returns what a Sync of two MP3 libraries would do now, kept up to date while the Sync page is in sight. */
export function useLibrarySync(pair: SyncedPair, choices: SyncChoices): LibrarySync {
  const left = useSyncedLibrary(pair.left);
  const right = useSyncedLibrary(pair.right);
  const commonAlbumKeys = useCommonAlbumKeys(pair);
  const unclearReason = findUnclearReason([left, right]);
  const isClear = unclearReason === null;
  const plan = useMemo(
    () =>
      isClear
        ? planSync({ left: left.synced, right: right.synced }, choices, commonAlbumKeys)
        : NO_PLAN,
    [isClear, left.synced, right.synced, choices, commonAlbumKeys],
  );
  const leftWork = listSyncWork(left.files.albums, plan.left);
  const rightWork = listSyncWork(right.files.albums, plan.right);

  return {
    left: describeSide(left, plan.left, leftWork, rightWork),
    right: describeSide(right, plan.right, rightWork, leftWork),
    plan,
    unclearReason,
    ...useTransferBetween(pair),
  };
}

/** Returns the albums of the channels that go to both libraries, by `toAlbumKey`. */
function useCommonAlbumKeys({ left, right }: SyncedPair): ReadonlySet<string> {
  const destinationChoices = useDestinationChoices();
  return useMemo(
    () => listCommonAlbumKeys([left, right], destinationChoices),
    [left, right, destinationChoices],
  );
}

/** Returns what the libraries are busy with, and how the last copying between them went. */
function useTransferBetween({
  left,
  right,
}: SyncedPair): Pick<LibrarySync, "busyAction" | "transfer" | "failureReason"> {
  const leftOwnAction = useMp3LibraryOwnAction(left);
  const rightOwnAction = useMp3LibraryOwnAction(right);
  const leftTransfer = useMp3LibraryTransfer(left);
  const rightTransfer = useMp3LibraryTransfer(right);
  const leftFailureReason = useMp3LibraryStatusOf(left, (status) => status.transferFailureReason);
  const rightFailureReason = useMp3LibraryStatusOf(right, (status) => status.transferFailureReason);
  const transfer = leftTransfer ?? rightTransfer;
  return {
    transfer,
    busyAction: transfer ?? leftOwnAction ?? rightOwnAction,
    // Both have what was between them; one that was connected anew hasn't
    failureReason: leftFailureReason === rightFailureReason ? leftFailureReason : null,
  };
}

/** Says why it can't be told what there is to sync; null when it can. */
function findUnclearReason(libraries: readonly ShownLibrary[]): string | null {
  const disconnectedLibraries = libraries.filter((library) => !library.isConnected);
  if (disconnectedLibraries.length > 0) {
    return `${disconnectedLibraries.map((library) => library.name).join(" and ")} not connected`;
  }
  const unreadLibrary = libraries.find((library) => !library.isRead);
  if (unreadLibrary) {
    return `Reading ${unreadLibrary.name}…`;
  }
  const partlyReadLibrary = libraries.find((library) => !library.isWhole);
  return partlyReadLibrary ? `Part of ${partlyReadLibrary.name} couldn't be read` : null;
}

function describeSide(
  library: ShownLibrary,
  actions: SyncActions,
  work: SyncWork,
  otherWork: SyncWork,
): SyncSide {
  return {
    ...library,
    actions,
    work,
    missingBytes: findMissingBytes(library.freeBytes, otherWork.copiedFiles, work.deletedFiles),
  };
}
