import { cn } from "cn";
import { Checkbox } from "@/components/ui/checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { formatSize } from "@/format/formats";
import { DownloadFill, DownloadToComeNote } from "./download-to-come-note";
import { FileListRow } from "./file-list-row";
import { FileRowButtons, NarrowFileRowButtons } from "./file-row-buttons";
import { getRowKey, type ListedFile } from "./listed-file";
import type { SendingOnRows } from "./listed-files";
import { useIsNarrowList } from "./narrow-list";
import { NewFilesMark } from "./new-files-mark";
import { PlannedChangesMark } from "./planned-changes-mark";
import { RowFill, type RowFilling } from "./row-fill";

/** Props of `FileRow`. */
interface FileRowProps {
  entryId: string;
  file: ListedFile;
  /** True for a file that isn't in the MP3 library yet: a small mark says so. */
  isToSend: boolean;
  isTicked: boolean;
  isLeaving: boolean;
  /** How the sending shows on the list's rows. */
  sending: SendingOnRows;
  /** True while the file can't be deleted (e.g. another deletion runs). */
  isDeletionBlocked: boolean;
  onTickedChange: (isTicked: boolean) => void;
  /** Called to delete the file; the user is asked first. */
  onDelete: () => void;
}

/**
 * One file: its tick box, its buttons (see `FileRowButtons`), the buttons of the page it came from (where
 * its tags hold the link), its name (in full on hover when cut off), a mark when Organize would change it,
 * and its size. While it is copied to the MP3 library, its row fills: blue among the files to send, green
 * in the MP3 library, where it shows dimmed and without a tick box until it has arrived. A file the last
 * sending brought keeps a soft green with a green left edge and is marked "New".
 *
 * Among the files to send, a file that is still downloaded shows dimmed, by its title, and fills with grey
 * as far as its download is, with where the download stands at the place of the size.
 *
 * In a narrow list the buttons show only while the mouse is on the row or the focus in it, over the end of
 * the name; one that is sent automatically keeps the sign of it.
 */
export function FileRow({
  entryId,
  file,
  isToSend,
  isTicked,
  isLeaving,
  sending,
  isDeletionBlocked,
  onTickedChange,
  onDelete,
}: FileRowProps) {
  const rowKey = getRowKey(file);
  const { download } = file;
  const isArriving = sending.arrivingKeys.has(rowKey);
  const isSent = sending.sentKeys.has(rowKey);
  const isNarrow = useIsNarrowList();
  const buttons = { file, isToSend, isArriving, isDeletionBlocked, onDelete };
  return (
    <FileListRow
      entryId={entryId}
      isLeaving={isLeaving}
      isLeavingSent={isToSend && isSent}
      isOpening={isArriving || download !== undefined}
      isMarkedNew={!isToSend && isSent}
      fill={
        <FileRowFills file={file} isToSend={isToSend} isLeaving={isLeaving} sending={sending} />
      }
      className={isNarrow ? "group/file pl-10" : "pl-16"}
    >
      <Checkbox
        checked={isTicked}
        disabled={isArriving}
        onCheckedChange={(checkedState) => onTickedChange(checkedState === true)}
        className={cn(isArriving && "invisible")}
      />
      {!isNarrow && <FileRowButtons {...buttons} />}
      <FileName file={file} isDimmed={isArriving || download !== undefined} />
      {isNarrow && <NarrowFileRowButtons {...buttons} />}
      {file.plannedChanges && <PlannedChangesMark file={file} changes={file.plannedChanges} />}
      {!isToSend && isSent && !isArriving && <NewFilesMark />}
      {download ? <DownloadToComeNote download={download} /> : <FileSize file={file} />}
    </FileListRow>
  );
}

/**
 * The fills behind a file's row: the sending's, and, among the files to send, its download's before
 * that.
 */
function FileRowFills({
  file,
  isToSend,
  isLeaving,
  sending,
}: Pick<FileRowProps, "file" | "isToSend" | "isLeaving" | "sending">) {
  return (
    <>
      {isToSend && <DownloadFill download={file.download} />}
      <RowFill
        tone={isToSend ? "outgoing" : "arriving"}
        // A row on its way out has no copying to show any more: its fill ends
        filling={isLeaving ? null : readFilling(file, sending)}
        hasEndedWell={(rowKey) => sending.sentKeys.has(rowKey)}
      />
    </>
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

function FileSize({ file }: { file: ListedFile }) {
  return (
    <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {formatSize(file.sizeBytes)}
    </span>
  );
}

/**
 * Returns what fills a file's row: its own copying, as far as it is; in full once it is copied, while the
 * row still stands for a file the list doesn't have yet.
 */
function readFilling(
  file: ListedFile,
  { copyingFile, arrivingKeys }: SendingOnRows,
): RowFilling | null {
  const rowKey = getRowKey(file);
  if (copyingFile?.rowKey === rowKey) {
    return { key: rowKey, fraction: copyingFile.copiedFraction };
  }
  return arrivingKeys.has(rowKey) ? { key: rowKey, fraction: 1 } : null;
}
