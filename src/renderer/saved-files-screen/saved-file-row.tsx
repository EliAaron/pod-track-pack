import { memo } from "react";
import { AppWindow, FolderOpen, Play, Trash2, X } from "lucide-react";
import { cn } from "cn";
import type { SavedFile } from "@shared/saved-files/saved-files-ipc";
import { LIST_ENTRY_ID_ATTRIBUTE } from "@/components/glide-into-place";
import { PageLinkButtons } from "@/components/page-link-buttons";
import { IconButton } from "@/components/icon-button";
import { Checkbox } from "@/components/ui/checkbox";
import { WithTooltip } from "@/components/with-tooltip";
import { DownloadTitle } from "@/downloads/download-title";
import { OWN_FILE_ICONS } from "@/downloads/own-file-icons";
import { formatDate, formatSize } from "@/format/formats";
import type { SavedFileActions } from "./use-saved-file-actions";

/**
 * The columns of the list: the tick box, the title (which takes the room the others leave), size, date, and
 * the buttons; in a wider window the format too, after the title.
 */
export const SAVED_FILE_COLUMNS_CLASS_NAME =
  "grid grid-cols-[auto_minmax(0,1fr)_4.5rem_5.5rem_12.5rem] items-center gap-x-3 px-3 @2xl:grid-cols-[auto_minmax(0,1fr)_11rem_4.5rem_5.5rem_12.5rem]";

/** Props of `SavedFileRow`. */
interface SavedFileRowProps {
  file: SavedFile;
  isTicked: boolean;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
  onToggleTicked: (fileId: string) => void;
  actions: SavedFileActions;
}

/**
 * One saved file: its tick box, what it is and its title, format, size, the day it was saved, and its
 * buttons: Open in browser and Copy link (of the page it came from), Play or Open, Show in folder, Remove
 * from list, and Delete. A click anywhere else on the row ticks it.
 */
function SavedFileRow({ file, isTicked, isLeaving, onToggleTicked, actions }: SavedFileRowProps) {
  const Icon = OWN_FILE_ICONS[file.form];
  return (
    <div
      {...{ [LIST_ENTRY_ID_ATTRIBUTE]: file.id }}
      className={cn(
        "animate-in border-t border-white/5 transition-opacity duration-standard fade-in",
        isLeaving && "pointer-events-none opacity-0",
      )}
    >
      <label
        className={cn(
          SAVED_FILE_COLUMNS_CLASS_NAME,
          "cursor-pointer py-1 text-sm transition-colors",
          isTicked ? "bg-sky-300/10" : "hover:bg-white/5",
        )}
      >
        <Checkbox checked={isTicked} onCheckedChange={() => onToggleTicked(file.id)} />
        <span className="flex min-w-0 items-center gap-2">
          <Icon aria-hidden className="size-4 shrink-0 text-sky-200" />
          <DownloadTitle title={file.title} form={file.form} />
        </span>
        <WithTooltip text={file.formatLabel} isShownOnlyWhenCutOff>
          <span className="hidden truncate text-muted-foreground @2xl:block">
            {file.formatLabel}
          </span>
        </WithTooltip>
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          {formatSize(file.sizeBytes)}
        </span>
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          {formatDate(file.savedAt)}
        </span>
        <SavedFileButtons file={file} actions={actions} />
      </label>
    </div>
  );
}

/** `SavedFileRow`, drawn again only when its own file or tick changes. */
export const MemoizedSavedFileRow = memo(SavedFileRow);

/** What can be done with one saved file. */
function SavedFileButtons({ file, actions }: Pick<SavedFileRowProps, "file" | "actions">) {
  return (
    <span className="flex items-center justify-end">
      <PageLinkButtons url={file.pageUrl} />
      <OpenFileButton file={file} onOpen={() => actions.open(file.id)} />
      <IconButton label="Show in folder" onClick={() => actions.showInFolder(file.filePath)}>
        <FolderOpen />
      </IconButton>
      <IconButton label="Remove from list" onClick={() => actions.removeFromList([file.id])}>
        <X />
      </IconButton>
      <IconButton label="Delete" onClick={() => actions.deleteFiles([file.id])}>
        <Trash2 />
      </IconButton>
    </span>
  );
}

/** Props of `OpenFileButton`. */
interface OpenFileButtonProps {
  file: SavedFile;
  onOpen: () => void;
}

/** Opens a file in the computer's usual program for it: audio and video are played. */
function OpenFileButton({ file, onOpen }: OpenFileButtonProps) {
  const isPlayed = file.form !== "linkedFile";
  return (
    <IconButton label={isPlayed ? "Play" : "Open"} onClick={onOpen}>
      {isPlayed ? <Play /> : <AppWindow />}
    </IconButton>
  );
}
