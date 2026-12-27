// How the Sync page writes what a Sync does, in a few words.

import type { SyncDirection } from "@shared/mp3-library-sync/sync-plan";
import { formatCount, formatSize } from "@/format/formats";
import type { LibrarySync, SyncSide } from "./use-library-sync";

/** Writes which way changes go between the two libraries, e.g. "One way: MP3 player to Backup". */
export function describeSyncDirection(
  direction: SyncDirection,
  leftName: string,
  rightName: string,
): string {
  switch (direction) {
    case "toRight":
      return `One way: ${leftName} to ${rightName}`;
    case "both":
      return "Both ways";
    case "toLeft":
      return `One way: ${rightName} to ${leftName}`;
  }
}

/** Writes how many files a Sync copies and deletes, e.g. "2 to copy · 1 to delete"; empty for none. */
export function describeSyncWork({ left, right }: LibrarySync): string {
  const copyCount = left.work.copiedFiles.length + right.work.copiedFiles.length;
  const deletionCount = left.work.deletedFiles.length + right.work.deletedFiles.length;
  const parts = [
    copyCount > 0 && `${copyCount} to copy`,
    deletionCount > 0 && `${deletionCount} to delete`,
  ];
  return parts.filter((part) => part !== false).join(" · ");
}

/**
 * Writes in which library room is missing for what a Sync copies, and how much, e.g. "Backup (120 MB over)";
 * empty where it all fits.
 */
export function describeSyncShortage({ left, right }: LibrarySync): string {
  return [left, right]
    .filter(({ missingBytes }) => missingBytes > 0)
    .map(({ name, missingBytes }) => `${name} (${formatSize(missingBytes)} over)`)
    .join(" and ");
}

/**
 * Writes from which library a Sync deletes files, how many from each where it does from both, and what becomes
 * of them, e.g. "Permanently deleted from MP3 player."
 */
export function describeSyncDeletions({ left, right }: LibrarySync): string {
  const sides = [left, right].filter(({ work }) => work.deletedFiles.length > 0);
  const describeSide = ({ name, work }: SyncSide) =>
    sides.length === 1 ? name : `${name} (${formatCount(work.deletedFiles.length, "file")})`;
  const trashNames = [...new Set(sides.map(({ trashName }) => trashName))];
  return trashNames
    .map((trashName) => {
      const names = sides
        .filter((side) => side.trashName === trashName)
        .map(describeSide)
        .join(" and ");
      return trashName === null
        ? `Permanently deleted from ${names}.`
        : `Moved from ${names} to ${trashName}.`;
    })
    .join(" ");
}
