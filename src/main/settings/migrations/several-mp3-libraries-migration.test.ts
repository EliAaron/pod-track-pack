import { describe, expect, it } from "vitest";
import { SEVERAL_MP3_LIBRARIES_MIGRATION } from "./several-mp3-libraries-migration";

const FOLDER = { markerId: "60f2565d", pathBelowDrive: "Podcasts" };
const SPACE = { freeBytes: 3000, totalBytes: 8000, readAtMilliseconds: 1_766_600_000_000 };

/** Returns the first library after the migration of the given sections. */
function migrateFirstLibrary(sections: Record<string, unknown>): Record<string, unknown> {
  const { mp3Libraries } = SEVERAL_MP3_LIBRARIES_MIGRATION.migrate(sections) as {
    mp3Libraries: { libraries: [Record<string, unknown>] };
  };
  return mp3Libraries.libraries[0];
}

describe("SEVERAL_MP3_LIBRARIES_MIGRATION", () => {
  it("makes the MP3 library the first of the list, with all that was kept of it", () => {
    const marks = {
      isMarkedByDefault: true,
      exceptions: { relativePaths: ["Health\\19.12 Sleep.mp3"], downloadIds: [] },
    };
    expect(
      SEVERAL_MP3_LIBRARIES_MIGRATION.migrate({
        mp3LibraryFolder: FOLDER,
        mp3LibrarySpace: { markerId: FOLDER.markerId, ...SPACE },
        mp3LibrarySending: { isSentAutomatically: true, isComputerCopyRemoved: false },
        mp3LibrarySendWhenReady: marks,
        mp3LibrarySentFiles: {
          files: [{ relativePath: "Health\\a.mp3", sizeBytes: 5, modifiedAtMilliseconds: 7 }],
        },
        downloads: { soundQualityId: "music" },
      }),
    ).toEqual({
      mp3LibrarySending: { isSentAutomatically: true, isComputerCopyRemoved: false },
      downloads: { soundQualityId: "music" },
      mp3Libraries: {
        libraries: [
          {
            id: "first",
            name: "MP3 library",
            folder: FOLDER,
            rememberedSpace: { markerId: FOLDER.markerId, ...SPACE },
            sendWhenReady: marks,
          },
        ],
      },
      filesToSend: {
        files: [
          {
            relativePath: "Health\\a.mp3",
            sizeBytes: 5,
            modifiedAtMilliseconds: 7,
            sentToLibraryIds: ["first"],
            isDone: true,
          },
        ],
      },
    });
  });

  it("leaves out the room that was read at another folder", () => {
    const library = migrateFirstLibrary({
      mp3LibraryFolder: FOLDER,
      mp3LibrarySpace: { markerId: "another", ...SPACE },
    });
    expect(library.rememberedSpace).toBeNull();
  });

  it("takes Send automatically as it was switched last, without the marks from before", () => {
    const library = migrateFirstLibrary({
      mp3LibrarySending: { isSentAutomatically: true },
      mp3LibrarySendWhenReady: {
        isMarkedByDefault: false,
        exceptions: { relativePaths: ["Health\\a.mp3"], downloadIds: [] },
      },
    });
    expect(library.sendWhenReady).toEqual({ isMarkedByDefault: true });
  });

  it("gives a first library without a folder where nothing was kept", () => {
    expect(migrateFirstLibrary({})).toEqual({
      id: "first",
      name: "MP3 library",
      folder: undefined,
      rememberedSpace: null,
      sendWhenReady: { isMarkedByDefault: false },
    });
  });
});
