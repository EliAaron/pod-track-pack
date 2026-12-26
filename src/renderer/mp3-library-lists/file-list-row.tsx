import { useState, type ReactNode } from "react";
import { cn } from "cn";
import { LIST_ENTRY_ID_ATTRIBUTE } from "@/components/glide-into-place";

/** Props of `FileListRow`. */
interface FileListRowProps {
  /** The row's id among the list's rows (see `ListEntry`). */
  entryId: string;
  /** True while the row fades out, about to leave the list. */
  isLeaving: boolean;
  /**
   * True for a leaving row whose file was just copied to an MP3 library: it stays for the glow of its fill,
   * then fades out.
   */
  isLeavingCopied?: boolean;
  /**
   * True for a row that joins the list by itself (a file arriving): it opens smoothly, moving the rows
   * below gently, instead of only fading in. Read when the row first shows.
   */
  isOpening?: boolean;
  /** The row's fill, drawn behind its content (see `RowFill`). */
  fill?: ReactNode;
  /** True for a row whose file the last copying brought: a soft green and a green left edge stay on it. */
  isMarkedNew?: boolean;
  /** Extra classes for the row's content, e.g. a heading's look. */
  className?: string;
  children: ReactNode;
}

/**
 * One row of a list: a tick box and what it ticks, so a click anywhere on the row ticks. The row fades in
 * when it appears, and out while it is about to leave; the green of a new file comes and goes smoothly too.
 */
export function FileListRow({
  entryId,
  isLeaving,
  isLeavingCopied = false,
  isOpening = false,
  fill,
  isMarkedNew = false,
  className,
  children,
}: FileListRowProps) {
  // How the row appears is settled when it first shows: changing it later would start it again
  const [isOpenedSmoothly] = useState(isOpening);
  const isGlowingOut = isLeaving && isLeavingCopied;
  return (
    <div
      {...{ [LIST_ENTRY_ID_ATTRIBUTE]: entryId }}
      className={cn(
        "grid border-t border-white/5 transition-opacity duration-standard",
        // One animation at a time: the row's leaving takes the place of its appearing
        !isGlowingOut && (isOpenedSmoothly ? "animate-row-open" : "animate-in fade-in"),
        isGlowingOut && "animate-row-copied-leave",
        isLeaving && "pointer-events-none",
        isLeaving && !isLeavingCopied && "opacity-0",
      )}
    >
      <div
        className={cn(
          "relative min-h-0 overflow-hidden transition-colors duration-slow",
          isMarkedNew && "bg-emerald-400/20",
        )}
      >
        {fill}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 w-0.5 bg-emerald-400 transition-opacity duration-slow",
            !isMarkedNew && "opacity-0",
          )}
        />
        <label
          className={cn(
            "relative flex cursor-pointer items-center gap-3 px-3 py-1.5 transition-colors select-none hover:bg-white/5",
            className,
          )}
        >
          {children}
        </label>
      </div>
    </div>
  );
}
