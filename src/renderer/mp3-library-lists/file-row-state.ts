import type { ReactNode } from "react";
import { getFileEntryId } from "./list-entries";
import { getRowKey, type ListedFile } from "./listed-file";
import type { CopyingDirection, ListedFiles } from "./listed-files";
import type { TickedFiles } from "./use-ticked-files";

/**
 * A file's row as the list around tells it. Each value stays the same until something changes for this very
 * file, so a memoized row is drawn again only then, not with every change in the list.
 */
export interface FileRowState {
  /** The row's id among the list's rows. */
  entryId: string;
  file: ListedFile;
  isTicked: boolean;
  /** Called to tick or untick files, named by their row keys. */
  onFilesTicked: TickedFiles["setFilesTicked"];
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
  /** True for a file that the list shows ahead of its arrival. */
  isArriving: boolean;
  /** True for a file that the last copying brought into the list. */
  isNew: boolean;
  /** True for a file that the last copying took from the list. */
  isCopiedOut: boolean;
  /** Where the file is copied now, as seen from the list; null while it isn't copied. */
  copyingDirection: CopyingDirection | null;
  /** How far the file's copying is (0 to 1). */
  copiedFraction: number;
}

/**
 * Draws a file's row in its list: a `FileRow` with what that list adds to it. Give a memoized component, and
 * the same function until what the list adds changes: with another one, every row is asked for again.
 */
export type RenderFileRow = (row: FileRowState) => ReactNode;

/** Returns how a file's row stands in its list. */
export function describeFileRow(
  file: ListedFile,
  { leavingKeys, ticks, copying }: Omit<ListedFiles, "albums">,
): FileRowState {
  const rowKey = getRowKey(file);
  const copyingFile = copying.copyingFile?.rowKey === rowKey ? copying.copyingFile : null;
  return {
    entryId: getFileEntryId(file),
    file,
    isTicked: ticks.tickedKeys.has(rowKey),
    onFilesTicked: ticks.setFilesTicked,
    isLeaving: leavingKeys.has(rowKey),
    isArriving: copying.arrivingKeys.has(rowKey),
    isNew: copying.arrivedKeys.has(rowKey),
    isCopiedOut: copying.copiedOutKeys.has(rowKey),
    copyingDirection: copyingFile?.direction ?? null,
    copiedFraction: copyingFile?.copiedFraction ?? 0,
  };
}
