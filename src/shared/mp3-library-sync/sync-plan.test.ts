import { describe, expect, it } from "vitest";
import { toAlbumKey } from "@shared/mp3-library/album-key";
import type { GoneFileState } from "@shared/mp3-library/gone-files";
import type { Mp3LibraryAlbum, Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import {
  keepPlannedInBoth,
  listPathsOfAction,
  planSync,
  SYNC_DIRECTIONS,
  type SyncAction,
  type SyncChoices,
  type SyncDirection,
  type SyncedLibrary,
  type SyncPlan,
} from "./sync-plan";

const HEALTH = "Health";
const SLEEP_PATH = "Health\\19.12 Sleep.mp3";

const SHARED_ALBUM_KEYS: ReadonlySet<string> = new Set([toAlbumKey(HEALTH)]);

const DEFAULT_CHOICES: SyncChoices = {
  direction: "both",
  scope: "channelsInBoth",
  areDeletionsSynced: true,
};

/** A file of a library, by its path below the library's folder. */
function createFile(relativePath: string): Mp3LibraryFile {
  return {
    relativePath,
    name: relativePath.split("\\").at(-1) ?? relativePath,
    albumTag: null,
    titleTag: null,
    pageUrl: null,
    plannedChanges: null,
    sizeBytes: 1000,
  };
}

/** Albums by name, with the paths of their files. */
function createAlbums(pathsByAlbum: Record<string, string[]>): Mp3LibraryAlbum[] {
  return Object.entries(pathsByAlbum).map(([name, paths]) => ({
    name,
    files: paths.map(createFile),
  }));
}

/** What a library has, had, and waits for, by the paths of the files by album. */
function createLibrary({
  has = {},
  waitsFor = {},
  gone = [],
}: {
  has?: Record<string, string[]>;
  waitsFor?: Record<string, string[]>;
  gone?: [albumName: string, name: string, state: GoneFileState][];
} = {}): SyncedLibrary {
  return {
    albums: createAlbums(has),
    waitingAlbums: createAlbums(waitsFor),
    goneFiles: gone.map(([albumName, name, state]) => ({ albumName, name, state })),
  };
}

function plan(
  left: SyncedLibrary,
  right: SyncedLibrary,
  choices: Partial<SyncChoices> = {},
): SyncPlan {
  return planSync({ left, right }, { ...DEFAULT_CHOICES, ...choices }, SHARED_ALBUM_KEYS);
}

/** The plan's actions as plain pairs, for comparing. */
function listActions({ left, right }: SyncPlan) {
  return { left: [...left], right: [...right] };
}

const NOTHING = { left: [], right: [] };

/** What the other library knows of a file it doesn't have; null where it never had it. */
type StateInOther = GoneFileState | null;

/** What is done with a file, by the direction, where deletions are synced and where they aren't. */
interface ExpectedActions {
  isSynced: Record<SyncDirection, SyncAction | null>;
  isLeft: Record<SyncDirection, SyncAction | null>;
}

const NEVER: Record<SyncDirection, null> = { toRight: null, both: null, toLeft: null };

/** The spec's table, for a file that only the left library has. */
const LEFT_FILE_TABLE: [stateInRight: StateInOther, expected: ExpectedActions][] = [
  [
    null,
    {
      isSynced: { toRight: "copy", both: "copy", toLeft: null },
      isLeft: { toRight: "copy", both: "copy", toLeft: null },
    },
  ],
  // A deletion in the right library is that library's change
  ["deleted", { isSynced: { toRight: null, both: "delete", toLeft: "delete" }, isLeft: NEVER }],
  ["moved", { isSynced: NEVER, isLeft: NEVER }],
  ["declined", { isSynced: NEVER, isLeft: NEVER }],
];

/** The direction seen from the other side. */
const MIRRORED_DIRECTIONS: Record<SyncDirection, SyncDirection> = {
  toRight: "toLeft",
  both: "both",
  toLeft: "toRight",
};

describe("planSync", () => {
  describe.each(LEFT_FILE_TABLE)(
    "a file whose state in the other library is %s",
    (state, table) => {
      const owner = createLibrary({ has: { [HEALTH]: [SLEEP_PATH] } });
      const other = createLibrary({
        gone: state === null ? [] : [[HEALTH, "19.12 Sleep.mp3", state]],
      });
      const cases = SYNC_DIRECTIONS.flatMap((direction) => [
        { direction, areDeletionsSynced: true, action: table.isSynced[direction] },
        { direction, areDeletionsSynced: false, action: table.isLeft[direction] },
      ]);

      it.each(cases)(
        "$direction, deletions synced: $areDeletionsSynced → $action",
        ({ direction, areDeletionsSynced, action }) => {
          const expectedActions = action === null ? [] : [[SLEEP_PATH, action]];
          expect(listActions(plan(owner, other, { direction, areDeletionsSynced }))).toEqual({
            left: expectedActions,
            right: [],
          });
          // The same file in the right library, seen from the other side
          const mirroredChoices = { direction: MIRRORED_DIRECTIONS[direction], areDeletionsSynced };
          expect(listActions(plan(other, owner, mirroredChoices))).toEqual({
            left: [],
            right: expectedActions,
          });
        },
      );
    },
  );

  it("leaves a file that both have, also at another place, in other letters, or of another size", () => {
    const left = createLibrary({ has: { Health: ["Health\\19.12 Sleep.mp3"] } });
    const right = createLibrary({ has: { HEALTH: ["19.12 SLEEP.MP3"] } });
    expect(listActions(plan(left, right))).toEqual(NOTHING);
  });

  it("takes files of one name in two albums for two files", () => {
    const left = createLibrary({ has: { [HEALTH]: ["Health\\Intro.mp3"] } });
    const right = createLibrary({ has: { News: ["News\\Intro.mp3"] } });
    expect(listActions(plan(left, right, { scope: "allFiles" }))).toEqual({
      left: [["Health\\Intro.mp3", "copy"]],
      right: [["News\\Intro.mp3", "copy"]],
    });
  });

  it("leaves a file that waits to be sent to the other library, whatever became of it there", () => {
    const left = createLibrary({ has: { [HEALTH]: [SLEEP_PATH] } });
    const waiting = { waitsFor: { [HEALTH]: [SLEEP_PATH] } };
    expect(listActions(plan(left, createLibrary(waiting)))).toEqual(NOTHING);
    const deletedBefore = createLibrary({
      ...waiting,
      gone: [[HEALTH, "19.12 Sleep.mp3", "deleted"]],
    });
    expect(listActions(plan(left, deletedBefore))).toEqual(NOTHING);
  });

  it("is about the shared channels' albums, or about all files", () => {
    const left = createLibrary({
      has: { [HEALTH]: [SLEEP_PATH], News: ["News\\22.12 Friday.mp3"], "": ["Loose.mp3"] },
    });
    expect(listActions(plan(left, createLibrary())).left).toEqual([[SLEEP_PATH, "copy"]]);
    expect(listActions(plan(left, createLibrary(), { scope: "allFiles" })).left).toEqual([
      [SLEEP_PATH, "copy"],
      ["News\\22.12 Friday.mp3", "copy"],
      ["Loose.mp3", "copy"],
    ]);
  });

  it("copies one of a file that is there twice, and deletes both", () => {
    const twice = createLibrary({ has: { [HEALTH]: [SLEEP_PATH, "19.12 Sleep.mp3"] } });
    expect(listActions(plan(twice, createLibrary())).left).toEqual([[SLEEP_PATH, "copy"]]);
    const deletedThere = createLibrary({ gone: [[HEALTH, "19.12 Sleep.mp3", "deleted"]] });
    expect(listActions(plan(twice, deletedThere)).left).toEqual([
      [SLEEP_PATH, "delete"],
      ["19.12 Sleep.mp3", "delete"],
    ]);
  });

  it("carries both libraries' changes at once", () => {
    const left = createLibrary({
      has: { [HEALTH]: ["Health\\Vitamin D.mp3", "Health\\Sleep.mp3", "Health\\Stress.mp3"] },
      gone: [[HEALTH, "Walking.mp3", "deleted"]],
    });
    const right = createLibrary({
      has: { [HEALTH]: ["Health\\Back pain.mp3", "Health\\Sleep.mp3", "Health\\Walking.mp3"] },
      gone: [[HEALTH, "Stress.mp3", "deleted"]],
    });
    expect(listActions(plan(left, right))).toEqual({
      left: [
        ["Health\\Vitamin D.mp3", "copy"],
        ["Health\\Stress.mp3", "delete"],
      ],
      right: [
        ["Health\\Back pain.mp3", "copy"],
        ["Health\\Walking.mp3", "delete"],
      ],
    });
  });
});

describe("keepPlannedInBoth", () => {
  it("keeps what both plans do alike", () => {
    const shownPlan: SyncPlan = {
      left: new Map([
        ["a.mp3", "copy"],
        ["b.mp3", "delete"],
        ["c.mp3", "copy"],
      ]),
      right: new Map([["d.mp3", "delete"]]),
    };
    const newPlan: SyncPlan = {
      left: new Map([
        ["a.mp3", "copy"],
        // Deleted in the other library since it was shown
        ["c.mp3", "delete"],
        ["e.mp3", "copy"],
      ]),
      right: new Map([["d.mp3", "delete"]]),
    };
    expect(listActions(keepPlannedInBoth(newPlan, shownPlan))).toEqual({
      left: [["a.mp3", "copy"]],
      right: [["d.mp3", "delete"]],
    });
  });
});

describe("listPathsOfAction", () => {
  it("names the files of one action", () => {
    const actions = new Map<string, SyncAction>([
      ["a.mp3", "copy"],
      ["b.mp3", "delete"],
      ["c.mp3", "copy"],
    ]);
    expect(listPathsOfAction(actions, "copy")).toEqual(["a.mp3", "c.mp3"]);
    expect(listPathsOfAction(actions, "delete")).toEqual(["b.mp3"]);
  });
});
