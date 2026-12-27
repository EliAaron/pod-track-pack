import { describe, expect, it } from "vitest";
import { MP3_LIBRARY_KINDS_MIGRATION } from "./mp3-library-kinds-migration";

describe("MP3_LIBRARY_KINDS_MIGRATION", () => {
  it("makes every MP3 library a folder, with what was kept of it", () => {
    const folder = { markerId: "60f2565d", pathBelowDrive: "Podcasts" };
    expect(
      MP3_LIBRARY_KINDS_MIGRATION.migrate({
        mp3Libraries: {
          libraries: [
            { id: "first", name: "MP3 player", folder, rememberedSpace: null },
            { id: "second", name: "Car", folder: null },
          ],
        },
        downloads: { soundQualityId: "music" },
      }),
    ).toEqual({
      mp3Libraries: {
        libraries: [
          {
            id: "first",
            name: "MP3 player",
            kindId: "folder",
            locator: folder,
            rememberedSpace: null,
          },
          { id: "second", name: "Car", kindId: "folder", locator: {} },
        ],
      },
      downloads: { soundQualityId: "music" },
    });
  });

  it("leaves a file without MP3 libraries as it is", () => {
    const sections = { downloads: { soundQualityId: "music" } };
    expect(MP3_LIBRARY_KINDS_MIGRATION.migrate(sections)).toEqual(sections);
  });
});
