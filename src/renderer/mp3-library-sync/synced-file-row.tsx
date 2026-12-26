import { memo } from "react";
import type { OfBothLibraries, SyncAction } from "@shared/mp3-library-sync/sync-plan";
import { FileRow } from "@/mp3-library-lists/file-row";
import type { FileRowState } from "@/mp3-library-lists/file-row-state";
import { SyncActionMark } from "./sync-action-mark";

/** Props of `SyncedFileRow`. */
interface SyncedFileRowProps extends FileRowState {
  /** What a Sync does with the file; undefined where it leaves it. */
  action: SyncAction | undefined;
  /** On which side the file's list is. */
  side: keyof OfBothLibraries<unknown>;
}

/** The row of one file on the Sync page, with what a Sync does with it. */
function SyncedFileRow({ action, side, ...row }: SyncedFileRowProps) {
  return <FileRow {...row} marks={<SyncActionMark action={action} side={side} />} />;
}

/** `SyncedFileRow`, drawn again only when something on it changes. */
export const MemoizedSyncedFileRow = memo(SyncedFileRow);
