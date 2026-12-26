import { describe, expect, it } from "vitest";
import {
  decideComputerCopy,
  findWaitingLibraryIds,
  NEW_WAITING_FILE_RECORD,
  type WaitingFileRecord,
} from "./waiting-file-record";

function createRecord(changes: Partial<WaitingFileRecord>): WaitingFileRecord {
  return { ...NEW_WAITING_FILE_RECORD, ...changes };
}

describe("findWaitingLibraryIds", () => {
  it("gives every library a new file goes to", () => {
    expect(findWaitingLibraryIds(createRecord({}), ["player", "card"])).toEqual(["player", "card"]);
  });

  it("leaves out the libraries that have the file and those that declined it", () => {
    const record = createRecord({ sentToLibraryIds: ["player"], declinedByLibraryIds: ["card"] });
    expect(findWaitingLibraryIds(record, ["player", "card", "drive"])).toEqual(["drive"]);
  });

  it("gives none once every library has it", () => {
    const record = createRecord({ sentToLibraryIds: ["player", "card"] });
    expect(findWaitingLibraryIds(record, ["player", "card"])).toEqual([]);
  });

  it("gives a library the file's channel got while the file still waits", () => {
    const record = createRecord({ sentToLibraryIds: ["player"] });
    expect(findWaitingLibraryIds(record, ["player", "card"])).toEqual(["card"]);
  });

  it("gives none for a file that is done, also when its channel gets another library", () => {
    const record = createRecord({ sentToLibraryIds: ["player"], isDone: true });
    expect(findWaitingLibraryIds(record, ["player", "card"])).toEqual([]);
  });
});

describe("decideComputerCopy", () => {
  it("removes the copy of a sent file, or keeps it where the user wants that", () => {
    const record = createRecord({ sentToLibraryIds: ["player"] });
    expect(decideComputerCopy(record, true)).toBe("removed");
    expect(decideComputerCopy(record, false)).toBe("kept");
  });

  it("goes by the library that has the file when another declined it", () => {
    const record = createRecord({ sentToLibraryIds: ["player"], declinedByLibraryIds: ["card"] });
    expect(decideComputerCopy(record, true)).toBe("removed");
  });

  it("moves a file that no library has to the Recycle Bin, whatever the setting", () => {
    const record = createRecord({ declinedByLibraryIds: ["player"] });
    expect(decideComputerCopy(record, true)).toBe("recycled");
    expect(decideComputerCopy(record, false)).toBe("recycled");
  });
});
