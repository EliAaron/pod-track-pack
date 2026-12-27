import { memo } from "react";
import { Mp3LibraryActionPanel } from "@/mp3-library/mp3-library-action-panel";
import { SyncChoicesRow } from "./sync-choices-row";
import { SyncSummaryRow } from "./sync-summary-row";
import { SyncedLists } from "./synced-lists";
import { useChosenSync, type ChosenSync } from "./use-chosen-sync";
import { useLibrarySync } from "./use-library-sync";

/**
 * The Sync page: two MP3 libraries and what is in them, each file marked with what a Sync would do with it,
 * the choices that decide that, and the button that does it. Ticked files are copied or moved by hand.
 * Memoized: it draws again when its own data changes, not whenever a library's page is shown.
 */
export const Mp3LibrarySyncPage = memo(function Mp3LibrarySyncPage() {
  const chosenSync = useChosenSync();
  if (chosenSync === null) {
    return null;
  }
  const { pair } = chosenSync;
  return (
    <>
      <SyncChoicesRow chosenSync={chosenSync} />
      {/* Another pair starts anew, with nothing ticked */}
      <SyncedPairPart key={`${pair.left} ${pair.right}`} chosenSync={chosenSync} />
    </>
  );
});

/** Props of `SyncedPairPart`. */
interface SyncedPairPartProps {
  chosenSync: ChosenSync;
}

/** The part of the page about the two chosen libraries: what a Sync does, how far it is, and their files. */
function SyncedPairPart({ chosenSync: { pair, choices, changeChoices } }: SyncedPairPartProps) {
  const sync = useLibrarySync(pair, choices);
  return (
    <div className="flex min-h-0 flex-1 animate-in flex-col duration-standard fade-in">
      <div className="py-3">
        <SyncSummaryRow sync={sync} choices={choices} onChoicesChange={changeChoices} />
      </div>
      <Mp3LibraryActionPanel action={sync.transfer} />
      <SyncedLists sync={sync} />
    </div>
  );
}
