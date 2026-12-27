import { toAlbumKey } from "@shared/mp3-library/album-key";
import { toFileKey } from "@shared/mp3-library/file-key";
import type { GoneFile } from "@shared/mp3-library/gone-files";
import type { Mp3LibraryAlbum } from "@shared/mp3-library/mp3-library";

/**
 * Whose changes a Sync carries to the other MP3 library, a change being a new file or a deleted one: the
 * left library's, both libraries', or the right one's.
 */
export const SYNC_DIRECTIONS = ["toRight", "both", "toLeft"] as const;

/** One of the directions of a Sync. */
export type SyncDirection = (typeof SYNC_DIRECTIONS)[number];

/** Which files a Sync is about: those of the channels that go to both MP3 libraries, or all of them. */
export const SYNC_SCOPES = ["channelsInBoth", "allFiles"] as const;

/** One of the scopes of a Sync. */
export type SyncScope = (typeof SYNC_SCOPES)[number];

/** The choices that say what a Sync does. */
export interface SyncChoices {
  direction: SyncDirection;
  scope: SyncScope;
  /** True to delete a file that was deleted in the other library; false leaves it. */
  areDeletionsSynced: boolean;
}

/** One of the two MP3 libraries of a Sync, as it is now. */
export interface SyncedLibrary {
  /** What is in it. */
  albums: readonly Mp3LibraryAlbum[];
  /** What was in it, or was to come, and isn't there. */
  goneFiles: readonly GoneFile[];
  /** What waits to be sent to it: a sending brings these, not a Sync. */
  waitingAlbums: readonly Mp3LibraryAlbum[];
}

/** What a Sync does with a file that only one of the two libraries has: copies it to the other, or deletes it. */
export const SYNC_ACTIONS = ["copy", "delete"] as const;

/** One of the things a Sync does with a file. */
export type SyncAction = (typeof SYNC_ACTIONS)[number];

/**
 * What a Sync does with the files of one library, by their paths below its folder; the files it leaves
 * aren't in it.
 */
export type SyncActions = ReadonlyMap<string, SyncAction>;

/** Something of each of a Sync's two libraries. */
export interface OfBothLibraries<TPart> {
  left: TPart;
  right: TPart;
}

/** What a Sync does with the files of each of the two libraries. */
export type SyncPlan = OfBothLibraries<SyncActions>;

/** What decides about the files of one of the two libraries. */
interface OwnFileRules {
  /** True where the library's new files are copied to the other one. */
  areNewFilesCopied: boolean;
  /** True where files that were deleted in the other library are deleted in this one. */
  areOtherDeletionsFollowed: boolean;
  isAlbumSynced: (albumName: string) => boolean;
}

/**
 * Plans a Sync of two MP3 libraries: what it does with each file that only one of them has. Two files are
 * the same when their album and name are.
 *
 * @param commonAlbumKeys The albums of the channels that go to both libraries, by `toAlbumKey`.
 */
export function planSync(
  { left, right }: OfBothLibraries<SyncedLibrary>,
  { direction, scope, areDeletionsSynced }: SyncChoices,
  commonAlbumKeys: ReadonlySet<string>,
): SyncPlan {
  const areLeftChangesCarried = direction !== "toLeft";
  const areRightChangesCarried = direction !== "toRight";
  const isAlbumSynced = (albumName: string) =>
    scope === "allFiles" || commonAlbumKeys.has(toAlbumKey(albumName));
  return {
    left: planOwnFiles(left, right, {
      areNewFilesCopied: areLeftChangesCarried,
      areOtherDeletionsFollowed: areRightChangesCarried && areDeletionsSynced,
      isAlbumSynced,
    }),
    right: planOwnFiles(right, left, {
      areNewFilesCopied: areRightChangesCarried,
      areOtherDeletionsFollowed: areLeftChangesCarried && areDeletionsSynced,
      isAlbumSynced,
    }),
  };
}

/** Plans what is done with the files of one library, by what became of them in the other one. */
function planOwnFiles(
  ownLibrary: SyncedLibrary,
  otherLibrary: SyncedLibrary,
  rules: OwnFileRules,
): SyncActions {
  // What the other library has, or will get by a sending
  const otherFileKeys = new Set([
    ...listFileKeys(otherLibrary.albums),
    ...listFileKeys(otherLibrary.waitingAlbums),
  ]);
  const statesInOther = new Map(
    otherLibrary.goneFiles.map((file) => [toFileKey(file), file.state]),
  );
  const copiedKeys = new Set<string>();
  const actions = new Map<string, SyncAction>();
  for (const { name: albumName, files } of ownLibrary.albums) {
    if (!rules.isAlbumSynced(albumName)) {
      continue;
    }
    for (const { name, relativePath } of files) {
      const key = toFileKey({ albumName, name });
      if (otherFileKeys.has(key)) {
        continue;
      }
      const stateInOther = statesInOther.get(key);
      // Of a file that is there twice, one is copied
      const isNewToOther = stateInOther === undefined && !copiedKeys.has(key);
      if (isNewToOther && rules.areNewFilesCopied) {
        copiedKeys.add(key);
        actions.set(relativePath, "copy");
      } else if (stateInOther === "deleted" && rules.areOtherDeletionsFollowed) {
        actions.set(relativePath, "delete");
      }
    }
  }
  return actions;
}

function listFileKeys(albums: readonly Mp3LibraryAlbum[]): string[] {
  return albums.flatMap(({ name: albumName, files }) =>
    files.map(({ name }) => toFileKey({ albumName, name })),
  );
}

/**
 * Returns the parts of a plan that another one has as well: what was shown to the user, as far as it is
 * still right.
 */
export function keepPlannedInBoth(plan: SyncPlan, otherPlan: SyncPlan): SyncPlan {
  return {
    left: keepActionsInBoth(plan.left, otherPlan.left),
    right: keepActionsInBoth(plan.right, otherPlan.right),
  };
}

function keepActionsInBoth(actions: SyncActions, otherActions: SyncActions): SyncActions {
  return new Map([...actions].filter(([path, action]) => otherActions.get(path) === action));
}

/** Returns the files that a Sync does the given thing with, by their paths below their library's folder. */
export function listPathsOfAction(actions: SyncActions, action: SyncAction): string[] {
  return [...actions].flatMap(([path, plannedAction]) => (plannedAction === action ? [path] : []));
}
