import { memo } from "react";
import type { SyncChoices } from "@shared/mp3-library-sync/sync-plan";
import { Mp3LibraryActionPanel } from "@/mp3-library/mp3-library-action-panel";
import { useMp3LibraryIds } from "@/mp3-library/mp3-library-status";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { SyncChoicesRow } from "./sync-choices-row";
import { MP3_LIBRARY_SYNC_SETTINGS } from "./sync-settings";
import { SyncSummaryRow } from "./sync-summary-row";
import { findSyncedPair, type SyncedPair } from "./synced-pair";
import { SyncedLists } from "./synced-lists";
import { useLibrarySync } from "./use-library-sync";

/**
 * The Sync page: two MP3 libraries and what is in them, each file marked with what a Sync would do with it,
 * the choices that decide that, and the button that does it. Ticked files are copied or moved by hand.
 * Memoized: it draws again when its own data changes, not whenever a library's page is shown.
 */
export const Mp3LibrarySyncPage = memo(function Mp3LibrarySyncPage() {
  const { values, updateValues } = usePersistentSettingsSection(MP3_LIBRARY_SYNC_SETTINGS);
  const libraryIds = useMp3LibraryIds();
  const pair = findSyncedPair(
    { left: values.leftLibraryId, right: values.rightLibraryId },
    libraryIds,
  );
  if (pair === null) {
    return null;
  }
  const changeChoices = (changes: Partial<SyncChoices>) =>
    updateValues((currentValues) => ({ ...currentValues, ...changes }));
  return (
    <>
      <SyncChoicesRow
        pair={pair}
        choices={values}
        onPairChange={({ left, right }) =>
          updateValues((currentValues) => ({
            ...currentValues,
            leftLibraryId: left,
            rightLibraryId: right,
          }))
        }
        onChoicesChange={changeChoices}
      />
      {/* Another pair starts anew, with nothing ticked */}
      <SyncedPairPart
        key={`${pair.left} ${pair.right}`}
        pair={pair}
        choices={values}
        onChoicesChange={changeChoices}
      />
    </>
  );
});

/** Props of `SyncedPairPart`. */
interface SyncedPairPartProps {
  pair: SyncedPair;
  choices: SyncChoices;
  onChoicesChange: (changes: Partial<SyncChoices>) => void;
}

/** The part of the page about the two chosen libraries: what a Sync does, how far it is, and their files. */
function SyncedPairPart({ pair, choices, onChoicesChange }: SyncedPairPartProps) {
  const sync = useLibrarySync(pair, choices);
  return (
    <div className="flex min-h-0 flex-1 animate-in flex-col duration-standard fade-in">
      <div className="py-3">
        <SyncSummaryRow sync={sync} choices={choices} onChoicesChange={onChoicesChange} />
      </div>
      <Mp3LibraryActionPanel action={sync.transfer} />
      <SyncedLists sync={sync} />
    </div>
  );
}
