import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/format/formats";
import { useLastPresent } from "@/hooks/use-last-present";

/** Props of `RemovalNote`. */
interface RemovalNoteProps {
  /** How many files were just taken off the list; null once that can't be undone any more. */
  removedCount: number | null;
  onUndo: () => void;
}

/** A small note over the screen's bottom while a removal from the list can be undone; it fades in and out. */
export function RemovalNote({ removedCount, onUndo }: RemovalNoteProps) {
  const shownCount = useLastPresent(removedCount);
  const isShown = removedCount !== null;
  return (
    <div
      role="status"
      className={cn(
        "absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-popover py-1 pr-1.5 pl-4 text-sm shadow-lg transition-opacity duration-standard",
        !isShown && "pointer-events-none opacity-0",
      )}
    >
      {isShown || shownCount !== null ? (
        <>
          {describeRemoval(shownCount ?? 1)}
          <Button variant="ghost" size="xs" disabled={!isShown} onClick={onUndo}>
            Undo
          </Button>
        </>
      ) : null}
    </div>
  );
}

function describeRemoval(count: number): string {
  return count === 1 ? "Removed from list" : `${formatCount(count, "file")} removed from list`;
}
