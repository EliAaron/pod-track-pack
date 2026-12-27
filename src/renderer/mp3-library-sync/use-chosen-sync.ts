import { useMemo } from "react";
import type { SyncChoices } from "@shared/mp3-library-sync/sync-plan";
import type { Mp3LibraryStatus } from "@shared/mp3-library/mp3-library";
import { useListFromMp3Libraries, useMp3LibraryIds } from "@/mp3-library/mp3-library-status";
import { usePersistentSettingsSection } from "@/settings/use-persistent-settings-section";
import { MP3_LIBRARY_SYNC_SETTINGS } from "./sync-settings";
import {
  chooseSyncedLibrary,
  findReadOnlySide,
  findSyncedPair,
  limitSyncChoices,
  type SyncedPair,
} from "./synced-pair";

/** What the Sync page is about: two MP3 libraries, and what a Sync does with their files. */
export interface ChosenSync {
  pair: SyncedPair;
  /** The choices as they apply to the two (see `limitSyncChoices`). */
  choices: SyncChoices;
  /** On which side files can only be copied from the library; null where on neither. */
  readOnlySide: keyof SyncedPair | null;
  chooseLibrary: (side: keyof SyncedPair, libraryId: string) => void;
  changeChoices: (changes: Partial<SyncChoices>) => void;
}

/**
 * Returns what the Sync page is about, as it was chosen last, with the ways to choose something else; null
 * while there are no two libraries to sync.
 */
export function useChosenSync(): ChosenSync | null {
  const { values, updateValues } = usePersistentSettingsSection(MP3_LIBRARY_SYNC_SETTINGS);
  const libraryIds = useMp3LibraryIds();
  const readOnlyIds = useListFromMp3Libraries(listReadOnlyIds);
  const libraries = useMemo(() => ({ libraryIds, readOnlyIds }), [libraryIds, readOnlyIds]);
  const pair = findSyncedPair(
    { left: values.leftLibraryId, right: values.rightLibraryId },
    libraries,
  );
  const readOnlySide = pair && findReadOnlySide(pair, libraries);
  const choices = useMemo(() => limitSyncChoices(values, readOnlySide), [values, readOnlySide]);
  return (
    pair && {
      pair,
      choices,
      readOnlySide,
      chooseLibrary: (side, libraryId) => {
        const { left, right } = chooseSyncedLibrary(pair, { side, libraryId }, libraries);
        updateValues((currentValues) => ({
          ...currentValues,
          leftLibraryId: left,
          rightLibraryId: right,
        }));
      },
      changeChoices: (changes) =>
        updateValues((currentValues) => ({ ...currentValues, ...changes })),
    }
  );
}

function listReadOnlyIds(libraries: readonly Mp3LibraryStatus[]): string[] {
  return libraries.filter(({ abilities }) => abilities.isReadOnly).map(({ id }) => id);
}
