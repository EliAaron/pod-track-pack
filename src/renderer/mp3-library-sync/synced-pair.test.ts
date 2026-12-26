import { describe, expect, it } from "vitest";
import { chooseSyncedLibrary, findSyncedPair } from "./synced-pair";

describe("findSyncedPair", () => {
  const libraryIds = ["player", "backup", "card"];

  it("has the chosen libraries", () => {
    const chosenPair = { left: "card", right: "player" };
    expect(findSyncedPair(chosenPair, libraryIds)).toEqual(chosenPair);
  });

  it("starts with the first two", () => {
    expect(findSyncedPair({ left: "", right: "" }, libraryIds)).toEqual({
      left: "player",
      right: "backup",
    });
  });

  it("puts the first of the others in the place of one that isn't there", () => {
    expect(findSyncedPair({ left: "removed", right: "player" }, libraryIds)).toEqual({
      left: "backup",
      right: "player",
    });
    expect(findSyncedPair({ left: "player", right: "removed" }, libraryIds)).toEqual({
      left: "player",
      right: "backup",
    });
  });

  it("never has a library on both sides", () => {
    expect(findSyncedPair({ left: "card", right: "card" }, libraryIds)).toEqual({
      left: "card",
      right: "player",
    });
  });

  it("has nothing while there are less than two libraries", () => {
    expect(findSyncedPair({ left: "player", right: "" }, ["player"])).toBeNull();
    expect(findSyncedPair({ left: "", right: "" }, [])).toBeNull();
  });
});

describe("chooseSyncedLibrary", () => {
  const pair = { left: "player", right: "backup" };

  it("changes the library of one side", () => {
    expect(chooseSyncedLibrary(pair, "right", "card")).toEqual({ left: "player", right: "card" });
  });

  it("has the two change places when the other side's is chosen", () => {
    expect(chooseSyncedLibrary(pair, "left", "backup")).toEqual({
      left: "backup",
      right: "player",
    });
  });
});
