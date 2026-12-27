import type { OfBothLibraries, SyncChoices } from "@shared/mp3-library-sync/sync-plan";

/** The two MP3 libraries of the Sync page, by their ids. */
export type SyncedPair = OfBothLibraries<string>;

/** The MP3 libraries that the two are chosen from, by their ids. */
export interface SyncableLibraries {
  /** All of them, in their order. */
  libraryIds: readonly string[];
  /** Those that files can only be copied from: there is nothing to sync between two of them. */
  readOnlyIds: readonly string[];
}

/**
 * Returns the two MP3 libraries that the Sync page is about: the chosen ones, and in the place of one that
 * can't be (none was chosen yet, it was removed, or both are read-only) the first of the others that can.
 * Null while there are no two libraries to sync.
 */
export function findSyncedPair(
  chosenPair: SyncedPair,
  libraries: SyncableLibraries,
): SyncedPair | null {
  const { libraryIds } = libraries;
  const chosenLeft = libraryIds.find((libraryId) => libraryId === chosenPair.left);
  const chosenRight = libraryIds.find((libraryId) => libraryId === chosenPair.right);
  const left =
    chosenLeft ??
    libraryIds.find(
      (libraryId) => chosenRight === undefined || canBeSynced(libraryId, chosenRight, libraries),
    );
  if (left === undefined) {
    return null;
  }
  const right =
    chosenRight !== undefined && canBeSynced(left, chosenRight, libraries)
      ? chosenRight
      : libraryIds.find((libraryId) => canBeSynced(left, libraryId, libraries));
  return right === undefined ? null : { left, right };
}

/**
 * Returns the pair once a library was chosen for one side. Where it can't be synced with the other side's
 * (it is that one, or both are read-only), the library that was on this side goes to the other.
 */
export function chooseSyncedLibrary(
  pair: SyncedPair,
  { side, libraryId }: { side: keyof SyncedPair; libraryId: string },
  libraries: SyncableLibraries,
): SyncedPair {
  const otherSide = side === "left" ? "right" : "left";
  return {
    ...pair,
    [side]: libraryId,
    [otherSide]: canBeSynced(libraryId, pair[otherSide], libraries) ? pair[otherSide] : pair[side],
  };
}

/** Returns on which side files can only be copied from the library; null where on neither. */
export function findReadOnlySide(
  { left, right }: SyncedPair,
  { readOnlyIds }: SyncableLibraries,
): keyof SyncedPair | null {
  if (readOnlyIds.includes(left)) {
    return "left";
  }
  return readOnlyIds.includes(right) ? "right" : null;
}

/**
 * Returns the choices as they apply to a pair with a library on one side that files can only be copied from
 * (null for neither): a Sync then goes from it to the other one, and takes all files, as no channel goes to
 * it.
 */
export function limitSyncChoices<TChoices extends SyncChoices>(
  choices: TChoices,
  readOnlySide: keyof SyncedPair | null,
): TChoices {
  return readOnlySide === null
    ? choices
    : {
        ...choices,
        direction: readOnlySide === "left" ? "toRight" : "toLeft",
        scope: "allFiles",
      };
}

function canBeSynced(
  firstId: string,
  secondId: string,
  { readOnlyIds }: SyncableLibraries,
): boolean {
  return firstId !== secondId && !(readOnlyIds.includes(firstId) && readOnlyIds.includes(secondId));
}
