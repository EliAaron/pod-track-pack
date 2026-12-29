import { cn } from "cn";
import { UNKNOWN_MP3_LIBRARY_STATUS } from "@shared/mp3-library/mp3-library";
import { KeptPanel } from "@/components/kept-panel";
import { ScreenPage } from "@/components/screen-page";
import { Mp3LibraryIdContext } from "@/mp3-library/mp3-library-id";
import {
  useMp3LibraryIds,
  useMp3LibraryStatus,
  useMp3LibraryStatusOf,
} from "@/mp3-library/mp3-library-status";
import { useIsMp3LibrarySyncShown, useShownMp3LibraryId } from "@/mp3-library/shown-mp3-library";
import { Mp3LibrarySyncPage } from "@/mp3-library-sync/mp3-library-sync-page";
import { ListArrangementChoice } from "./list-arrangement-choice";
import { Mp3LibraryPage } from "./mp3-library-page";
import { Mp3LibraryTabs } from "./mp3-library-tabs";
import { ReadOnlyLibraryPage } from "./read-only-library-page";

/**
 * The MP3 library screen: a tab for each MP3 library beside the screen's name, with the button that adds
 * one, and the chosen library's page, which fades in: where the library is and its settings, its room, how
 * far a sending to it or an organizing of its files is, the files to send (also while it isn't connected),
 * and what is in it, by album. With several libraries a last tab shows the Sync page.
 */
export function Mp3LibraryScreen() {
  const libraryIds = useMp3LibraryIds();
  const shownLibraryId = useShownMp3LibraryId();
  const isSyncShown = useIsMp3LibrarySyncShown();
  const isShownOneReadOnly = useMp3LibraryStatusOf(
    shownLibraryId ?? UNKNOWN_MP3_LIBRARY_STATUS.id,
    (status) => status.abilities.isReadOnly,
  );
  const hasArrangementChoice = !isSyncShown && !isShownOneReadOnly;
  return (
    <ScreenPage
      title="MP3 library"
      tabs={
        <Mp3LibraryTabs
          libraryIds={libraryIds}
          shownLibraryId={shownLibraryId}
          isSyncShown={isSyncShown}
        />
      }
      actions={
        // The Sync page has its own arrangement, and a library that is read-only a single list; the choice
        // keeps its place, so the tabs stay in theirs
        <span
          inert={!hasArrangementChoice}
          className={cn(
            "transition-opacity duration-standard",
            !hasArrangementChoice && "pointer-events-none opacity-0",
          )}
        >
          <ListArrangementChoice />
        </span>
      }
      contentClassName="relative"
    >
      {libraryIds.map((libraryId) => (
        <KeptPanel key={libraryId} isShown={libraryId === shownLibraryId} className="flex flex-col">
          <Mp3LibraryIdContext value={libraryId}>
            <OneLibraryPage />
          </Mp3LibraryIdContext>
        </KeptPanel>
      ))}
      {libraryIds.length > 1 && (
        <KeptPanel isShown={isSyncShown} className="flex flex-col">
          <Mp3LibrarySyncPage />
        </KeptPanel>
      )}
    </ScreenPage>
  );
}

/** The page of one MP3 library, by what can be done with its files. */
function OneLibraryPage() {
  const isReadOnly = useMp3LibraryStatus((status) => status.abilities.isReadOnly);
  return isReadOnly ? <ReadOnlyLibraryPage /> : <Mp3LibraryPage />;
}
