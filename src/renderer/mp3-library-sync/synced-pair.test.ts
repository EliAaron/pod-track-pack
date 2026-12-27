import { describe, expect, it } from "vitest";
import type { SyncChoices } from "@shared/mp3-library-sync/sync-plan";
import {
  chooseSyncedLibrary,
  findReadOnlySide,
  findSyncedPair,
  limitSyncChoices,
  type SyncableLibraries,
} from "./synced-pair";

const LIBRARIES: SyncableLibraries = {
  libraryIds: ["player", "backup", "card"],
  readOnlyIds: [],
};

const WITH_SHARED_ONES: SyncableLibraries = {
  libraryIds: ["dana's", "player", "eli's", "card"],
  readOnlyIds: ["dana's", "eli's"],
};

describe("findSyncedPair", () => {
  it("has the chosen libraries", () => {
    const chosenPair = { left: "card", right: "player" };
    expect(findSyncedPair(chosenPair, LIBRARIES)).toEqual(chosenPair);
  });

  it("starts with the first two", () => {
    expect(findSyncedPair({ left: "", right: "" }, LIBRARIES)).toEqual({
      left: "player",
      right: "backup",
    });
  });

  it("puts the first of the others in the place of one that isn't there", () => {
    expect(findSyncedPair({ left: "removed", right: "player" }, LIBRARIES)).toEqual({
      left: "backup",
      right: "player",
    });
    expect(findSyncedPair({ left: "player", right: "removed" }, LIBRARIES)).toEqual({
      left: "player",
      right: "backup",
    });
  });

  it("never has a library on both sides", () => {
    expect(findSyncedPair({ left: "card", right: "card" }, LIBRARIES)).toEqual({
      left: "card",
      right: "player",
    });
  });

  it("never has two libraries that files can only be copied from", () => {
    expect(findSyncedPair({ left: "", right: "" }, WITH_SHARED_ONES)).toEqual({
      left: "dana's",
      right: "player",
    });
    expect(findSyncedPair({ left: "eli's", right: "dana's" }, WITH_SHARED_ONES)).toEqual({
      left: "eli's",
      right: "player",
    });
    expect(findSyncedPair({ left: "removed", right: "eli's" }, WITH_SHARED_ONES)).toEqual({
      left: "player",
      right: "eli's",
    });
  });

  it("has nothing while there are no two libraries to sync", () => {
    const onlyPlayer = { libraryIds: ["player"], readOnlyIds: [] };
    expect(findSyncedPair({ left: "player", right: "" }, onlyPlayer)).toBeNull();
    expect(findSyncedPair({ left: "", right: "player" }, onlyPlayer)).toBeNull();
    expect(findSyncedPair({ left: "", right: "" }, { libraryIds: [], readOnlyIds: [] })).toBeNull();
  });
});

describe("chooseSyncedLibrary", () => {
  const pair = { left: "player", right: "backup" };

  it("changes the library of one side", () => {
    const choice = { side: "right", libraryId: "card" } as const;
    expect(chooseSyncedLibrary(pair, choice, LIBRARIES)).toEqual({ left: "player", right: "card" });
  });

  it("has the two change places when the other side's is chosen", () => {
    const choice = { side: "left", libraryId: "backup" } as const;
    expect(chooseSyncedLibrary(pair, choice, LIBRARIES)).toEqual({
      left: "backup",
      right: "player",
    });
  });

  it("moves the side's library over when files can only be copied from the other two", () => {
    const choice = { side: "right", libraryId: "eli's" } as const;
    expect(
      chooseSyncedLibrary({ left: "dana's", right: "card" }, choice, WITH_SHARED_ONES),
    ).toEqual({ left: "card", right: "eli's" });
  });
});

describe("limitSyncChoices", () => {
  const choices: SyncChoices = {
    direction: "both",
    scope: "channelsInBoth",
    areDeletionsSynced: true,
  };
  const limitForPair = (left: string, right: string) =>
    limitSyncChoices(choices, findReadOnlySide({ left, right }, WITH_SHARED_ONES));

  it("leaves the choices where files can be sent to both libraries", () => {
    expect(limitForPair("player", "card")).toBe(choices);
  });

  it("goes only from a library that is read-only, with all its files", () => {
    expect(limitForPair("dana's", "card")).toEqual({
      direction: "toRight",
      scope: "allFiles",
      areDeletionsSynced: true,
    });
    expect(limitForPair("player", "eli's")).toEqual({
      direction: "toLeft",
      scope: "allFiles",
      areDeletionsSynced: true,
    });
  });
});
