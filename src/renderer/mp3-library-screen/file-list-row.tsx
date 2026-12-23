import type { ReactNode } from "react";
import { cn } from "cn";
import { LIST_ENTRY_ID_ATTRIBUTE } from "@/components/glide-into-place";

/** Props of `FileListRow`. */
interface FileListRowProps {
  /** The row's id among the list's rows (see `Mp3LibraryListEntry`). */
  entryId: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
  /** Extra classes for the row's content, e.g. a heading's look. */
  className?: string;
  children: ReactNode;
}

/**
 * One row of the list: a tick box and what it ticks, so a click anywhere on the row ticks. The row fades
 * in when it appears, and out while it is about to leave.
 */
export function FileListRow({ entryId, isLeaving, className, children }: FileListRowProps) {
  return (
    <div
      {...{ [LIST_ENTRY_ID_ATTRIBUTE]: entryId }}
      className={cn(
        "animate-in border-t border-white/5 transition-opacity duration-standard fade-in",
        isLeaving && "pointer-events-none opacity-0",
      )}
    >
      <label
        className={cn(
          "flex cursor-pointer items-center gap-3 px-3 py-1.5 transition-colors select-none hover:bg-white/5",
          className,
        )}
      >
        {children}
      </label>
    </div>
  );
}
