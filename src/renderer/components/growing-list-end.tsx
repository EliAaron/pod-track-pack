import type { CSSProperties, ReactNode } from "react";
import { cn } from "cn";
import { CONTENT_END_ATTRIBUTE } from "@/hooks/use-near-end-watch";

/** The class and style that fade placeholders in as they come and out as the loading ends. */
export interface PlaceholderFade {
  className: string;
  style: CSSProperties;
}

/**
 * The end of a list that grows as more loads (e.g. a channel's episodes): a busy area of placeholders
 * while more is on its way, a note while it waits for the user to ask for more, and a call when the end
 * comes near.
 */
export interface GrowingListEnd {
  /** Rows of placeholders after the entries while more is on its way (0 for none). */
  placeholderRows: number;
  /** How the placeholders fade in and out. */
  placeholderFade: PlaceholderFade;
  /**
   * What shows under the entries while nothing is on its way but more can be asked for (e.g. a "Load
   * earlier episodes" button, once the list waits for the user); null otherwise.
   */
  endNote: ReactNode;
  /**
   * Called while the list's end is near, or its entries don't fill its area: to load more.
   * `isScrollingDown` is true when the user scrolled down to it (see `useNearEndWatch`). The end is the
   * entries' end: the busy area doesn't count.
   */
  onNearEnd: (isScrollingDown: boolean) => void;
  /** A change makes the list check again whether its end is near (e.g. once more can be loaded). */
  recheckKey: unknown;
}

/** The attributes that mark the busy area's first placeholder as the end of the list's entries. */
function markContentEnd(isFirst: boolean) {
  return isFirst ? { [CONTENT_END_ATTRIBUTE]: "" } : {};
}

/** Props of `PlaceholderRow`. */
interface PlaceholderRowProps {
  columnCount: number;
  fade: PlaceholderFade;
  /** The busy area's first placeholder: where the list's entries end (see `CONTENT_END_ATTRIBUTE`). */
  isFirst: boolean;
}

/** A table row standing in for an entry on its way. */
export function PlaceholderRow({ columnCount, fade, isFirst }: PlaceholderRowProps) {
  return (
    <tr className={cn(fade.className)} style={fade.style} aria-hidden {...markContentEnd(isFirst)}>
      <td colSpan={columnCount} className="px-2 py-1.5">
        <div className="h-9 animate-pulse rounded bg-white/5" />
      </td>
    </tr>
  );
}

/** Props of `EndNoteRow`. */
interface EndNoteRowProps {
  columnCount: number;
  /** The note (see `GrowingListEnd.endNote`). */
  children: ReactNode;
}

/**
 * A table's end note (see `GrowingListEnd.endNote`): a last row, where the rows end, its note at the left
 * of what shows, also while the table is scrolled sideways.
 */
export function EndNoteRow({ columnCount, children }: EndNoteRowProps) {
  return (
    <tr {...markContentEnd(true)}>
      <td colSpan={columnCount} className="p-0">
        <div className="sticky left-0 w-fit px-2 py-3">{children}</div>
      </td>
    </tr>
  );
}
