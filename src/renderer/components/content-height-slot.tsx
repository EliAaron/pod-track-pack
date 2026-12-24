import type { ReactNode } from "react";
import { cn } from "cn";
import { useLastPresent } from "@/hooks/use-last-present";

/** The space kept free below the slot's content while it is open. */
const GAP_BELOW_PIXELS = 16;

/** Props of `ContentHeightSlot`. */
interface ContentHeightSlotProps {
  /**
   * How tall the content is when nothing limits it, in pixels (see `useNaturalHeightWatch`); 0 closes the
   * slot; null while that isn't measured yet.
   */
  contentHeightPixels: number | null;
  /** The slot's largest height, as a share of its column's height (0 to 1); all of it when not given. */
  maxHeightShare?: number;
  /**
   * True while the height follows rows that glide into place (see `useGlideIntoPlace`): it then changes
   * at their pace, otherwise at that of content changing as the user acts.
   */
  isFollowingGlide: boolean;
  children: ReactNode;
}

/**
 * A place in a column that is as tall as its content needs, up to a largest height, with a gap below it:
 * it opens, grows, shrinks, and closes smoothly (also when its largest height changes), moving what is
 * below it gently. The content fills the slot, so a list in it scrolls once it is taller than the slot.
 */
export function ContentHeightSlot({
  contentHeightPixels,
  maxHeightShare,
  isFollowingGlide,
  children,
}: ContentHeightSlotProps) {
  const openHeightPixels =
    contentHeightPixels === null || contentHeightPixels === 0
      ? contentHeightPixels
      : contentHeightPixels + GAP_BELOW_PIXELS;
  // Until its content was first measured the slot is as tall as it comes out, then as last measured
  const heightPixels = useLastPresent(openHeightPixels);
  return (
    <div
      className={cn(
        "min-h-0 overflow-hidden transition-[height]",
        // A slot that may take the whole column gives way to what else is in the column
        maxHeightShare === undefined ? "shrink" : "shrink-0",
        isFollowingGlide ? "duration-automatic" : "duration-standard",
      )}
      style={{
        height:
          heightPixels === null
            ? undefined
            : `min(${heightPixels}px, ${(maxHeightShare ?? 1) * 100}%)`,
      }}
    >
      <div className="flex h-full flex-col" style={{ paddingBottom: GAP_BELOW_PIXELS }}>
        {children}
      </div>
    </div>
  );
}
