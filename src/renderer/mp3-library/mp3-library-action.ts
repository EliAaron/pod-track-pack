import { useMemo } from "react";
import {
  readCopyingDoneFraction,
  type CopyingProgress,
  type OrganizingProgress,
  type TransferKind,
  type TransferProgress,
} from "@shared/mp3-library/mp3-library";
import { isolateDirection } from "@shared/text/text-direction";
import type { WorkTimes } from "@shared/timing/work-times";
import { useMp3LibraryIds, useMp3LibraryNames, useMp3LibraryStatusOf } from "./mp3-library-status";

/** What an MP3 library is busy with, as the notes about it show it. */
export interface Mp3LibraryAction {
  /** A sending to it, an organizing of its files, or a copying between it and another library. */
  kind: "sending" | "organizing" | "transfer";
  /** The library it is the work of: of a copying between two, the one that was asked for it. */
  libraryId: string;
  /** What it is in a word, e.g. "Sending". */
  name: string;
  /** What it is, with the library's name, e.g. "Sending to MP3 player". */
  title: string;
  /** How far it is (0 to 1). */
  doneFraction: number;
  /** Which file it is at (from 1). */
  currentFileNumber: number;
  /** Of how many; 0 while it is found out what there is to do. */
  totalCount: number;
  /** The file it is at; empty once it is done with all. */
  currentFileName: string;
  /** Where files are copied: how much is copied so far, and how much in all. Null for an organizing. */
  sizes: { doneBytes: number; totalBytes: number } | null;
  /** When it began and is expected to end. */
  times: WorkTimes;
}

/** What a transfer between two MP3 libraries is called while it runs. */
const TRANSFER_NAMES: Readonly<Record<TransferKind, string>> = {
  sync: "Syncing",
  copy: "Copying",
  move: "Moving",
};

/**
 * Returns the sending to an MP3 library or the organizing of its files that is in progress, kept up to
 * date; null while none is. The same object comes back until it changes.
 */
export function useMp3LibraryOwnAction(libraryId: string): Mp3LibraryAction | null {
  const libraryName = useMp3LibraryStatusOf(libraryId, (status) => status.name);
  const sending = useMp3LibraryStatusOf(libraryId, (status) => status.sending);
  const organizing = useMp3LibraryStatusOf(libraryId, (status) => status.organizing);
  return useMemo(() => {
    if (sending) {
      const name = "Sending";
      return {
        kind: "sending",
        libraryId,
        name,
        title: `${name} to ${isolateDirection(libraryName)}`,
        ...describeCopying(sending),
      };
    }
    return organizing ? describeOrganizing(organizing, { libraryId, libraryName }) : null;
  }, [sending, organizing, libraryId, libraryName]);
}

/**
 * Returns the copying between an MP3 library and another one that is in progress, kept up to date; null
 * while none is. The same object comes back until it changes.
 */
export function useMp3LibraryTransfer(libraryId: string): Mp3LibraryAction | null {
  const transfer = useMp3LibraryStatusOf(libraryId, (status) => status.transfer);
  const libraryIds = useMp3LibraryIds();
  const names = useMp3LibraryNames();
  return useMemo(
    () =>
      transfer && {
        kind: "transfer",
        libraryId,
        name: TRANSFER_NAMES[transfer.kind],
        title: writeTransferTitle(
          transfer,
          libraryIds.map((id) => ({ id, name: isolateDirection(names[id] ?? "") })),
        ),
        ...describeCopying(transfer),
      },
    [transfer, libraryId, libraryIds, names],
  );
}

/** Writes what a transfer is: "Syncing A and B", with the libraries in their order, or "Copying to B". */
function writeTransferTitle(
  { kind, sourceLibraryId, targetLibraryId }: TransferProgress,
  libraries: readonly { id: string; name: string }[],
): string {
  const name = TRANSFER_NAMES[kind];
  if (kind === "sync") {
    const syncedLibraries = libraries.filter(({ id }) =>
      [sourceLibraryId, targetLibraryId].includes(id),
    );
    return `${name} ${syncedLibraries.map((library) => library.name).join(" and ")}`;
  }
  return `${name} to ${libraries.find(({ id }) => id === targetLibraryId)?.name ?? ""}`;
}

/** Returns how far a copying of files into an MP3 library is. */
function describeCopying(
  copying: CopyingProgress,
): Omit<Mp3LibraryAction, "kind" | "libraryId" | "name" | "title"> {
  return {
    doneFraction: readCopyingDoneFraction(copying),
    currentFileNumber: Math.min(copying.copiedCount + 1, copying.totalCount),
    totalCount: copying.totalCount,
    currentFileName: copying.currentFileName,
    sizes: { doneBytes: copying.copiedBytes, totalBytes: copying.totalBytes },
    times: copying.times,
  };
}

function describeOrganizing(
  organizing: OrganizingProgress,
  { libraryId, libraryName }: { libraryId: string; libraryName: string },
): Mp3LibraryAction {
  const name = "Organizing";
  return {
    kind: "organizing",
    libraryId,
    name,
    title: `${name} ${isolateDirection(libraryName)}`,
    doneFraction: organizing.doneFraction,
    currentFileNumber: Math.min(organizing.organizedCount + 1, organizing.totalCount),
    totalCount: organizing.totalCount,
    currentFileName: organizing.currentFileName,
    sizes: null,
    times: organizing.times,
  };
}
