import { describe, expect, it } from "vitest";
import { toFileKey, type FileIdentity } from "@shared/mp3-library/file-key";
import { SeenFiles, type SeenFile, type SeenFileState } from "./seen-files";

const SLEEP: FileIdentity = { albumName: "Health", name: "19.12 Sleep.mp3" };
const STRESS: FileIdentity = { albumName: "Health", name: "15.12 Stress.mp3" };

const NOTHING_WAITS: ReadonlySet<string> = new Set();

/** The list under test, with a way to look at what it keeps. */
function createSeenFiles(keptFiles: SeenFile[] = []) {
  let savedFiles: readonly SeenFile[] = keptFiles;
  let saveCount = 0;
  const seenFiles = new SeenFiles({
    load: () => [...keptFiles],
    save: (files) => {
      savedFiles = files;
      saveCount++;
    },
  });
  return {
    seenFiles,
    getStates: (file: FileIdentity): Record<string, SeenFileState> | undefined =>
      savedFiles.find((saved) => toFileKey(saved) === toFileKey(file))?.statesByLibraryId,
    getSaveCount: () => saveCount,
  };
}

describe("SeenFiles", () => {
  it("notes a file that is gone from a library as deleted there, while another has it", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteReading("player", [SLEEP, STRESS], NOTHING_WAITS);
    seenFiles.noteReading("card", [SLEEP], NOTHING_WAITS);
    seenFiles.noteReading("player", [STRESS], NOTHING_WAITS);
    expect(getStates(SLEEP)).toEqual({ player: "deleted", card: "there" });
    expect(getStates(STRESS)).toEqual({ player: "there" });
  });

  it("knows a file by its album and name in any letter case", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteArrived("player", SLEEP);
    seenFiles.noteReading(
      "player",
      [{ albumName: "HEALTH", name: "19.12 sleep.MP3" }],
      NOTHING_WAITS,
    );
    expect(getStates(SLEEP)).toEqual({ player: "there" });
  });

  it("forgets a file that no library has any more", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteReading("player", [SLEEP], NOTHING_WAITS);
    seenFiles.noteReading("player", [], NOTHING_WAITS);
    expect(getStates(SLEEP)).toBeUndefined();
  });

  it("remembers that a file was deleted while it still waits for another library", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteReading("player", [SLEEP], NOTHING_WAITS);
    seenFiles.noteReading("player", [], new Set([toFileKey(SLEEP)]));
    expect(getStates(SLEEP)).toEqual({ player: "deleted" });
  });

  it("knows a sent file that was deleted before the library was ever read", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteArrived("player", SLEEP);
    seenFiles.noteArrived("card", SLEEP);
    seenFiles.noteReading("player", [], NOTHING_WAITS);
    expect(getStates(SLEEP)).toEqual({ player: "deleted", card: "there" });
  });

  it("notes a file deleted from To send as declined, unless the library has it", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteArrived("player", STRESS);
    seenFiles.noteDeclined("player", [SLEEP, STRESS]);
    expect(getStates(SLEEP)).toEqual({ player: "declined" });
    expect(getStates(STRESS)).toEqual({ player: "there" });
  });

  it("doesn't take a moved file for deleted, also when it is read before it is gone", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteReading("player", [SLEEP], NOTHING_WAITS);
    seenFiles.noteArrived("card", SLEEP);
    seenFiles.noteMoved("player", SLEEP);
    seenFiles.noteReading("player", [], NOTHING_WAITS);
    expect(getStates(SLEEP)).toEqual({ player: "moved", card: "there" });
    // The move ended before its deletion: the file is still there
    seenFiles.noteReading("player", [SLEEP], NOTHING_WAITS);
    expect(getStates(SLEEP)).toEqual({ player: "there", card: "there" });
  });

  it("lists what isn't in a library though it was or was to come, with what became of it", () => {
    const { seenFiles } = createSeenFiles([
      { ...SLEEP, statesByLibraryId: { player: "deleted", card: "there" } },
      { ...STRESS, statesByLibraryId: { player: "there", card: "declined" } },
    ]);
    expect(seenFiles.listGoneFiles("player")).toEqual([{ ...SLEEP, state: "deleted" }]);
    expect(seenFiles.listGoneFiles("card")).toEqual([{ ...STRESS, state: "declined" }]);
    expect(seenFiles.listGoneFiles("drive")).toEqual([]);
  });

  it("takes a file downloaded again for new where it isn't there", () => {
    const { seenFiles, getStates } = createSeenFiles([
      { ...SLEEP, statesByLibraryId: { player: "deleted", card: "there", drive: "declined" } },
    ]);
    seenFiles.noteDownloaded(SLEEP);
    expect(getStates(SLEEP)).toEqual({ card: "there" });
  });

  it("forgets what was seen in a library that is removed", () => {
    const { seenFiles, getStates } = createSeenFiles();
    seenFiles.noteReading("player", [SLEEP, STRESS], NOTHING_WAITS);
    seenFiles.noteReading("card", [SLEEP], NOTHING_WAITS);
    seenFiles.forgetLibrary("player");
    expect(getStates(SLEEP)).toEqual({ card: "there" });
    expect(getStates(STRESS)).toBeUndefined();
  });

  it("writes nothing when a reading finds nothing new", () => {
    const { seenFiles, getSaveCount } = createSeenFiles();
    seenFiles.noteReading("player", [SLEEP], NOTHING_WAITS);
    seenFiles.noteReading("player", [SLEEP], NOTHING_WAITS);
    expect(getSaveCount()).toBe(1);
  });
});
