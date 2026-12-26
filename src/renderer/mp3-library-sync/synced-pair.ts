import type { OfBothLibraries } from "@shared/mp3-library-sync/sync-plan";

/** The two MP3 libraries of the Sync page, by their ids. */
export type SyncedPair = OfBothLibraries<string>;

/**
 * Returns the two MP3 libraries that the Sync page is about: the chosen ones, and for one that isn't there
 * (none was chosen yet, or it was removed) the first of the others. Null while there are less than two.
 */
export function findSyncedPair(
  chosenPair: SyncedPair,
  libraryIds: readonly string[],
): SyncedPair | null {
  const [chosenLeftId, chosenRightId] = [chosenPair.left, chosenPair.right].map((chosenId) =>
    libraryIds.find((libraryId) => libraryId === chosenId),
  );
  const left = chosenLeftId ?? libraryIds.find((libraryId) => libraryId !== chosenRightId);
  const right =
    chosenRightId !== undefined && chosenRightId !== left
      ? chosenRightId
      : libraryIds.find((libraryId) => libraryId !== left);
  return left === undefined || right === undefined ? null : { left, right };
}

/**
 * Returns the pair once a library was chosen for one side. When it is the one of the other side, the two
 * change places.
 */
export function chooseSyncedLibrary(
  pair: SyncedPair,
  side: keyof SyncedPair,
  libraryId: string,
): SyncedPair {
  const otherSide = side === "left" ? "right" : "left";
  return libraryId === pair[otherSide]
    ? { left: pair.right, right: pair.left }
    : { ...pair, [side]: libraryId };
}
