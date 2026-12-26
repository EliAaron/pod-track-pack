import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { cn } from "cn";
import type { OfBothLibraries, SyncAction } from "@shared/mp3-library-sync/sync-plan";
import { useLastPresent } from "@/hooks/use-last-present";

/** Props of `SyncActionMark`. */
interface SyncActionMarkProps {
  /** What a Sync does with the file; undefined where it leaves it. */
  action: SyncAction | undefined;
  /** On which side the file's list is: a copy goes to the other one. */
  side: keyof OfBothLibraries<unknown>;
}

/**
 * What a Sync does with a file, on its row: an arrow to the other library and "copy", or "delete". It fades
 * in and out in a place of its own that is there on every row, so nothing moves as the choices change.
 */
export function SyncActionMark({ action, side }: SyncActionMarkProps) {
  const shownAction = useLastPresent(action ?? null);
  const Icon = shownAction === "delete" ? X : side === "left" ? ArrowRight : ArrowLeft;
  return (
    <span className="flex w-16 shrink-0 text-xs">
      {shownAction && (
        <span
          key={shownAction}
          aria-hidden={action === undefined}
          className={cn(
            "flex animate-in items-center gap-1 transition-opacity duration-standard fade-in",
            shownAction === "delete" ? "text-red-300" : "text-sky-300",
            action === undefined && "opacity-0",
          )}
        >
          <Icon className="size-3.5" />
          {shownAction}
        </span>
      )}
    </span>
  );
}
