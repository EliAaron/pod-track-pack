import { useRef } from "react";
import type { SavedFile } from "@shared/saved-files/saved-files-ipc";
import { useGlideIntoPlace } from "@/components/glide-into-place";
import { TickAllCheckbox } from "@/components/tick-all-checkbox";
import type { TickedKeys } from "@/state/ticked-keys";
import { MemoizedSavedFileRow, SAVED_FILE_COLUMNS_CLASS_NAME } from "./saved-file-row";
import type { SavedFileActions } from "./use-saved-file-actions";

/** Props of `SavedFileList`. */
interface SavedFileListProps {
  files: readonly SavedFile[];
  /** The files whose rows fade out, about to leave the list. */
  leavingIds: ReadonlySet<string>;
  ticks: TickedKeys;
  actions: SavedFileActions;
}

/**
 * The saved files in a list that scrolls, under the names of its columns. Files about to leave fade out;
 * once they have left, the rows after them glide into their new places.
 */
export function SavedFileList({ files, leavingIds, ticks, actions }: SavedFileListProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  useGlideIntoPlace(
    contentRef,
    files,
    (file) => file.id,
    (file) => leavingIds.has(file.id),
  );
  return (
    // Rows leaving move the others (which glide), never the scroll position (see `useGlideIntoPlace`)
    <div className="@container min-h-0 flex-1 animate-in overflow-y-auto rounded-lg border border-white/10 duration-standard [overflow-anchor:none] fade-in">
      <div className="sticky top-0 z-10 bg-background">
        <div
          className={`${SAVED_FILE_COLUMNS_CLASS_NAME} bg-white/5 py-2 text-xs text-muted-foreground`}
        >
          <TickAllCheckbox
            label="All files"
            showsLabel={false}
            tickedCount={ticks.tickedKeys.size}
            totalCount={files.length}
            onChange={(isTicked) =>
              ticks.setTicked(
                files.map((file) => file.id),
                isTicked,
              )
            }
          />
          <span>Title</span>
          <span className="hidden @2xl:block">Format</span>
          <span>Size</span>
          <span>Saved</span>
        </div>
      </div>
      <div ref={contentRef}>
        {files.map((file) => (
          <MemoizedSavedFileRow
            key={file.id}
            file={file}
            isTicked={ticks.tickedKeys.has(file.id)}
            isLeaving={leavingIds.has(file.id)}
            onToggleTicked={ticks.toggleTicked}
            actions={actions}
          />
        ))}
      </div>
    </div>
  );
}
