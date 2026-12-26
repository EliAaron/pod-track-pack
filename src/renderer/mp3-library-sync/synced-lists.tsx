import { useRef } from "react";
import { cn } from "cn";
import { useElementSizeFromFirstPicture } from "@/hooks/use-element-size";
import {
  hasRoomSideBySide,
  ListWidthContext,
  type ListWidth,
} from "@/mp3-library-lists/list-width";
import { SyncedLibrarySection } from "./synced-library-section";
import type { LibrarySync } from "./use-library-sync";

/**
 * The least width, in pixels, in which the lists side by side have headings with room for the words of the
 * Copy and Move buttons; in less these are icons.
 */
const NARROWEST_WITH_WORDS_PIXELS = 1000;

/** Props of `SyncedLists`. */
interface SyncedListsProps {
  sync: LibrarySync;
}

/**
 * What is in the two MP3 libraries, side by side; one above the other where there is no room for that, and
 * scrolling together where they don't both fit.
 */
export function SyncedLists({ sync }: SyncedListsProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const { width: widthPixels } = useElementSizeFromFirstPicture(areaRef);
  const isSideBySide = hasRoomSideBySide(widthPixels);
  return (
    <div
      ref={areaRef}
      className={cn(
        "flex min-h-0 flex-1 gap-4 text-sm",
        !isSideBySide && "flex-col overflow-y-auto",
      )}
    >
      <ListWidthContext value={isSideBySide ? readHalfWidth(widthPixels) : "full"}>
        <SyncedLibrarySection sync={sync} side="left" />
        <SyncedLibrarySection sync={sync} side="right" />
      </ListWidthContext>
    </div>
  );
}

/** Returns how much width a list has that has half of the given one. */
function readHalfWidth(widthPixels: number): ListWidth {
  return widthPixels >= NARROWEST_WITH_WORDS_PIXELS ? "half" : "tightHalf";
}
