import type { ReactNode } from "react";
import { cn } from "cn";
import { SelectionBar } from "@/components/selection-bar";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import type { OptionIcon } from "@/settings/setting-options";
import { describeListSize } from "./list-size";
import { getRowKey } from "./listed-file";
import { leaveOutArrivingFiles, type ListedFiles } from "./listed-files";

/** Props of `SectionHeading`. */
export interface SectionHeadingProps {
  /** The list's name, e.g. "To send". */
  title: string;
  icon: OptionIcon;
  files: ListedFiles;
  /** True gives the heading the blue of the files to send. */
  isToSend: boolean;
  /** The list's buttons, at the heading's right. */
  actions: ReactNode;
  /** The buttons that act on the ticked files, in place of the list's size and buttons while files are ticked. */
  selectionActions: ReactNode;
}

/**
 * The heading of one of the MP3 library screen's lists, fixed above its rows: a tick box for all its files,
 * its name, how many files it has, what they take, and how many more are being downloaded, and its buttons.
 * While files are ticked, how many they are and their own buttons stand there instead (see `SelectionBar`).
 */
export function SectionHeading({
  title,
  icon,
  files: { albums, ticks, sending },
  isToSend,
  actions,
  selectionActions,
}: SectionHeadingProps) {
  // The list's own files: one shown ahead of its arrival isn't counted or ticked yet
  const ownFiles = albums.flatMap((album) => leaveOutArrivingFiles(album.files, sending));
  const Icon = icon;
  return (
    <div
      className={cn(
        "flex min-h-11 shrink-0 items-center gap-3 border-b border-white/10 py-1.5 pr-2 pl-2.5",
        isToSend ? "bg-sky-300/10" : "bg-white/5",
      )}
    >
      <TickAllCheckbox
        label={`All files: ${title}`}
        showsLabel={false}
        tickedCount={ticks.tickedFiles.length}
        totalCount={ownFiles.length}
        onChange={(isTicked) => ticks.setFilesTicked(ownFiles.map(getRowKey), isTicked)}
      />
      <Icon className={cn("size-4", isToSend ? "text-sky-300" : "text-muted-foreground")} />
      <h2 className="font-medium whitespace-nowrap">{title}</h2>
      <SelectionBar
        selectedCount={ticks.tickedFiles.length}
        onClear={ticks.clearTicks}
        actions={selectionActions}
      >
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground tabular-nums">
          {describeListSize(ownFiles) || "No files"}
        </span>
        <span className="flex shrink-0 items-center gap-2">{actions}</span>
      </SelectionBar>
    </div>
  );
}
