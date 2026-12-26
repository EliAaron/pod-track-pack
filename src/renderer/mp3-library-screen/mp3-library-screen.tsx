import { cn } from "cn";
import { UNKNOWN_MP3_LIBRARY_STATUS } from "@shared/mp3-library/mp3-library";
import { KeptPanel } from "@/components/kept-panel";
import { ScreenPage } from "@/components/screen-page";
import { Mp3LibraryIdContext } from "@/mp3-library/mp3-library-id";
import { useMp3LibraryIds } from "@/mp3-library/mp3-library-status";
import { useIsMp3LibrarySyncShown, useShownMp3LibraryId } from "@/mp3-library/shown-mp3-library";
import { Mp3LibrarySyncPage } from "@/mp3-library-sync/mp3-library-sync-page";
import { ListArrangementChoice } from "./list-arrangement-choice";
import { Mp3LibraryPage, Mp3LibraryPageContent, Mp3LibraryPlaceNotes } from "./mp3-library-page";
import { Mp3LibraryTabs } from "./mp3-library-tabs";
import { useMp3LibraryPageFiles } from "./use-mp3-library-page-files";

/**
 * The MP3 library screen: where the MP3 library is and its room, how far a sending to it or an organizing
 * of its files is, the files to send (also while it isn't connected), the downloads still coming among
 * them, and what is in it, by album. A sending shows on the files' own rows in both lists. Several MP3
 * libraries have a page each, and a tab beside the screen's name; after them comes the Sync page's.
 */
export function Mp3LibraryScreen() {
  const libraryIds = useMp3LibraryIds();
  if (libraryIds.length > 1) {
    return <SeveralLibrariesScreen libraryIds={libraryIds} />;
  }
  // Until the libraries have arrived, the screen is that of a library nothing is known of
  const libraryId = libraryIds[0] ?? UNKNOWN_MP3_LIBRARY_STATUS.id;
  return (
    <Mp3LibraryIdContext key={libraryId} value={libraryId}>
      <OnlyLibraryScreen />
    </Mp3LibraryIdContext>
  );
}

/** The screen of the only MP3 library: where it is stands beside the screen's name. */
function OnlyLibraryScreen() {
  const files = useMp3LibraryPageFiles();
  return (
    <ScreenPage
      title="MP3 library"
      subtitle={<Mp3LibraryPlaceNotes failureReason={files.failureReason} />}
      actions={<ListArrangementChoice />}
    >
      <Mp3LibraryPageContent files={files} />
    </ScreenPage>
  );
}

/**
 * The screen of several MP3 libraries: a tab for each and one for the Sync page, and the chosen one's page,
 * which fades in.
 */
function SeveralLibrariesScreen({ libraryIds }: { libraryIds: readonly string[] }) {
  const shownLibraryId = useShownMp3LibraryId();
  const isSyncShown = useIsMp3LibrarySyncShown();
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
        // The Sync page has its own arrangement; the choice keeps its place, so the tabs stay in theirs
        <span
          inert={isSyncShown}
          className={cn(
            "transition-opacity duration-standard",
            isSyncShown && "pointer-events-none opacity-0",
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
            <Mp3LibraryPage />
          </Mp3LibraryIdContext>
        </KeptPanel>
      ))}
      <KeptPanel isShown={isSyncShown} className="flex flex-col">
        <Mp3LibrarySyncPage />
      </KeptPanel>
    </ScreenPage>
  );
}
