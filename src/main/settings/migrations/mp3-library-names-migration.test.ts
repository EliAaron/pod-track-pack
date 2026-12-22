import { describe, expect, it } from "vitest";
import { MP3_LIBRARY_NAMES_MIGRATION } from "./mp3-library-names-migration";

describe("MP3_LIBRARY_NAMES_MIGRATION", () => {
  it("renames the player's sections and keeps their values", () => {
    const chosenFolder = { markerId: "60f2565d", pathBelowDrive: "Podcasts" };
    expect(
      MP3_LIBRARY_NAMES_MIGRATION.migrate({
        playerFolder: chosenFolder,
        playerSending: { isSentAutomatically: false },
        downloads: { soundQualityId: "music" },
      }),
    ).toEqual({
      mp3LibraryFolder: chosenFolder,
      mp3LibrarySending: { isSentAutomatically: false },
      downloads: { soundQualityId: "music" },
    });
  });

  it("names the MP3 library's screen and settings page where the player's were shown", () => {
    expect(
      MP3_LIBRARY_NAMES_MIGRATION.migrate({
        mainWindowScreen: { activeScreen: "player" },
        settingsScreen: { shownCategory: "player" },
      }),
    ).toEqual({
      mainWindowScreen: { activeScreen: "mp3Library" },
      settingsScreen: { shownCategory: "mp3Library" },
    });
  });

  it("leaves other screens and values it can't read as they are", () => {
    const sections = { mainWindowScreen: { activeScreen: "downloads" }, settingsScreen: "broken" };
    expect(MP3_LIBRARY_NAMES_MIGRATION.migrate(sections)).toEqual(sections);
  });
});
