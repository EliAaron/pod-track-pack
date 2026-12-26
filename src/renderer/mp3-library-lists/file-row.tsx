import type { ReactNode } from "react";
import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { formatSize } from "@/format/formats";
import { FileListRow } from "./file-list-row";
import type { FileRowState } from "./file-row-state";
import { useIsNarrowList } from "./list-width";
import { getRowKey, type ListedFile } from "./listed-file";
import { NewFilesMark } from "./new-files-mark";
import { RowFill, type RowFilling } from "./row-fill";

/** Props of `FileRow`: what the list around tells of the row, and what is added to it. */
interface FileRowProps extends FileRowState {
  /** The row's buttons (see `FileRowButtons`): before the file's name; after it in a narrow list. */
  buttons?: ReactNode;
  /** Marks between the file's name and its size, e.g. what Organize would change in the file. */
  marks?: ReactNode;
  /** What stands in the place of the file's size, e.g. how far its download is. */
  sizeNote?: ReactNode;
  /** Another fill of the row, under the copying's, e.g. its download's. */
  otherFill?: ReactNode;
}

/**
 * One file: its tick box, its name (in full on hover when cut off), its size, and what its list adds. While
 * the file is copied, its row fills: blue where it is copied from the list, green where it arrives in it;
 * an arriving file shows dimmed and without a tick box until it is there. A file the last copying brought
 * keeps a soft green with a green left edge and is marked "New".
 */
export function FileRow({ buttons, marks, sizeNote, otherFill, ...row }: FileRowProps) {
  const { file, isLeaving, isArriving, isNew, isCopiedOut } = row;
  const isToCome = isArriving || file.download !== undefined;
  const isNarrow = useIsNarrowList();
  return (
    <FileListRow
      entryId={row.entryId}
      isLeaving={isLeaving}
      isLeavingCopied={isCopiedOut}
      isOpening={isToCome}
      isMarkedNew={isNew}
      fill={
        <>
          {otherFill}
          <RowFill
            // A row on its way out has no copying to show any more: its fill ends
            filling={isLeaving ? null : readFilling(row)}
            hasEndedWell={() => isNew || isCopiedOut}
          />
        </>
      }
      className={isNarrow ? "group/file pl-10" : "pl-16"}
    >
      <Checkbox
        checked={row.isTicked}
        disabled={isArriving}
        onCheckedChange={(checkedState) =>
          row.onFilesTicked([getRowKey(file)], checkedState === true)
        }
        className={cn(isArriving && "invisible")}
      />
      {!isNarrow && buttons}
      <FileName file={file} isDimmed={isToCome} />
      {isNarrow && buttons}
      {isNew && !isArriving && <NewFilesMark />}
      {marks}
      {sizeNote ?? <FileSize sizeBytes={file.sizeBytes} />}
    </FileListRow>
  );
}

/**
 * A file's name, in full on hover when it is cut off; dimmed for a file that isn't there yet (it is
 * arriving, or still downloaded and named by its title).
 */
function FileName({ file, isDimmed }: { file: ListedFile; isDimmed: boolean }) {
  return (
    <WithTooltip text={file.name} isShownOnlyWhenCutOff>
      {/* A file's name reads left to right also with a Hebrew title in it: it starts with its date and
          ends with ".mp3"; a title alone reads its own way */}
      <span
        dir={file.download ? "auto" : "ltr"}
        className={cn(
          "min-w-0 flex-1 truncate transition-opacity duration-standard",
          isDimmed && "opacity-60",
        )}
      >
        {file.name}
      </span>
    </WithTooltip>
  );
}

/** A file's size, wide enough for most: what stands before it is one below the other in the list's rows. */
function FileSize({ sizeBytes }: { sizeBytes: number }) {
  return (
    <span className="min-w-14 shrink-0 text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {formatSize(sizeBytes)}
    </span>
  );
}

/**
 * Returns what fills a file's row: its own copying, as far as it is; in full once it is copied, while the
 * row still stands for a file the list doesn't have yet.
 */
function readFilling({
  file,
  isArriving,
  copyingDirection,
  copiedFraction,
}: FileRowState): RowFilling | null {
  const rowKey = getRowKey(file);
  if (copyingDirection !== null) {
    return { key: rowKey, tone: copyingDirection, fraction: copiedFraction };
  }
  return isArriving ? { key: rowKey, tone: "arriving", fraction: 1 } : null;
}
