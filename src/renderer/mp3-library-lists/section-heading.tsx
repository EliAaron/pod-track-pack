import type { ReactNode } from "react";
import { cn } from "cn";
import { SelectionBar } from "@/components/selection-bar";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import type { OptionIcon } from "@/settings/setting-options";
import { describeListSize } from "./list-size";
import { writeListTitle, type ListTitle } from "./list-title";
import { getRowKey } from "./listed-file";
import { leaveOutArrivingFiles, type ListedFiles } from "./listed-files";

/** Props of `SectionHeading`. */
export interface SectionHeadingProps extends ListTitle {
  icon: OptionIcon;
  files: ListedFiles;
  /** True for the files to send: the heading then has their blue. */
  isToSend?: boolean;
  /** The list's buttons, at the heading's right. */
  actions?: ReactNode;
  /** The buttons that act on the ticked files, in place of the list's size and buttons while files are ticked. */
  selectionActions: ReactNode;
}

/**
 * The heading of a list, fixed above its rows: a tick box for all its files, its name, how many files it
 * has, what they take, and how many more are being downloaded, and its buttons. While files are ticked,
 * how many they are and their own buttons stand there instead (see `SelectionBar`).
 */
export function SectionHeading({
  title,
  libraryName,
  icon,
  files: { albums, ticks, copying },
  isToSend = false,
  actions,
  selectionActions,
}: SectionHeadingProps) {
  // The list's own files: one shown ahead of its arrival isn't counted or ticked yet
  const ownFiles = albums.flatMap((album) => leaveOutArrivingFiles(album.files, copying));
  const Icon = icon;
  return (
    <div
      className={cn(
        "flex min-h-11 shrink-0 items-center gap-3 border-b border-white/10 py-1.5 pr-2 pl-2.5",
        isToSend ? "bg-sky-300/10" : "bg-white/5",
      )}
    >
      <TickAllCheckbox
        label={`All files: ${writeListTitle({ title, libraryName })}`}
        showsLabel={false}
        tickedCount={ticks.tickedFiles.length}
        totalCount={ownFiles.length}
        onChange={(isTicked) => ticks.setFilesTicked(ownFiles.map(getRowKey), isTicked)}
      />
      <Icon
        className={cn("size-4 shrink-0", isToSend ? "text-sky-300" : "text-muted-foreground")}
      />
      <ListName title={title} libraryName={libraryName} />
      <SelectionBar
        selectedCount={ticks.tickedFiles.length}
        onClear={ticks.clearTicks}
        actions={selectionActions}
      >
        {/* Of the bar's parts the one that is cut off where there is little room */}
        <span className="w-0 flex-1 truncate text-xs text-muted-foreground tabular-nums">
          {describeListSize(ownFiles) || "No files"}
        </span>
        <span className="flex shrink-0 items-center gap-2">{actions}</span>
      </SelectionBar>
    </div>
  );
}

/** The list's name. A library's long name leaves the buttons their room, cut off then (in full on hover). */
function ListName({ title, libraryName }: ListTitle) {
  return (
    <h2
      className={cn(
        "flex gap-1 font-medium",
        libraryName === undefined ? "shrink-0" : "max-w-2/5 min-w-0",
      )}
    >
      <span className="shrink-0">{title}</span>
      {libraryName !== undefined && (
        <WithTooltip text={libraryName} isShownOnlyWhenCutOff>
          <bdi className="min-w-0 truncate">{libraryName}</bdi>
        </WithTooltip>
      )}
    </h2>
  );
}
