import { describe, expect, it } from "vitest";
import type { PlannedFileChanges } from "@shared/mp3-library/mp3-library";
import {
  mp3LibraryOrganizingSettingsSection,
  type Mp3LibraryOrganizingSettings,
} from "@shared/mp3-library/mp3-library-settings";
import { planFileChanges, type FileToOrganize } from "./organizing-plan";

const DEFAULT_SETTINGS = mp3LibraryOrganizingSettingsSection.defaults;

function file(
  relativePath: string,
  albumTag: string | null,
  titleTag: string | null = relativePath.replace(/^.*\\/, "").replace(/\.[^.]*$/, ""),
): FileToOrganize {
  return { relativePath, albumTag, titleTag };
}

function plan(
  fileToOrganize: FileToOrganize,
  settings: Partial<Mp3LibraryOrganizingSettings> = {},
): PlannedFileChanges | null {
  return planFileChanges(fileToOrganize, { ...DEFAULT_SETTINGS, ...settings });
}

function changes(planned: Partial<PlannedFileChanges>): PlannedFileChanges {
  return { folderName: null, fileName: null, albumTag: null, titleTag: null, ...planned };
}

/** Returns the file as it is once its planned changes are made. */
function applyChanges(original: FileToOrganize, planned: PlannedFileChanges): FileToOrganize {
  const parts = original.relativePath.split("\\");
  const fileName = planned.fileName ?? parts.at(-1) ?? "";
  const folderParts = planned.folderName === null ? parts.slice(0, -1) : [planned.folderName];
  return {
    relativePath: [...folderParts, fileName].join("\\"),
    albumTag: planned.albumTag ?? original.albumTag,
    titleTag: planned.titleTag ?? original.titleTag,
  };
}

describe("planFileChanges: folder and album", () => {
  it("leaves a file in its album's folder as it is", () => {
    expect(plan(file("Health\\19.12 Sleep.mp3", "Health"))).toBeNull();
  });

  it("doesn't tell letter case apart, as Windows doesn't", () => {
    expect(plan(file("health\\a.mp3", "Health"))).toBeNull();
  });

  it("compares with the album's name as made safe for a folder", () => {
    expect(plan(file("News Today\\a.mp3", "News: Today"))).toBeNull();
  });

  it("counts a folder below the album's folder as the album's", () => {
    expect(plan(file("Health\\Old\\a.mp3", "Health"))).toBeNull();
  });

  it("moves a file into its album's folder by default", () => {
    expect(plan(file("הרב אללוף.mp3", "הרב אללוף"))).toEqual(changes({ folderName: "הרב אללוף" }));
    expect(plan(file("Other\\Old\\a.mp3", "News: Today"))).toEqual(
      changes({ folderName: "News Today" }),
    );
  });

  it("tags a file with its folder's name when the rule says so", () => {
    const settings = { folderAndAlbumRule: "tagWithFolderName" } as const;
    expect(plan(file("GYM\\Old\\a.mp3", "Workout"), settings)).toEqual(
      changes({ albumTag: "GYM" }),
    );
    // Directly in the MP3 library's folder there is no folder's name to take
    expect(plan(file("a.mp3", "Workout"), settings)).toBeNull();
  });

  it("leaves the file when the rule says so", () => {
    expect(plan(file("Other\\a.mp3", "Health"), { folderAndAlbumRule: "leave" })).toBeNull();
  });

  it("tags a file without an album tag with its folder's name, unless switched off", () => {
    expect(plan(file("GYM\\a.mp3", null))).toEqual(changes({ albumTag: "GYM" }));
    expect(
      plan(file("GYM\\a.mp3", null), { isUntaggedFileTaggedWithFolderName: false }),
    ).toBeNull();
  });

  it("leaves a file without an album tag directly in the MP3 library's folder", () => {
    expect(plan(file("a.mp3", null))).toBeNull();
  });
});

describe("planFileChanges: title and file name", () => {
  it("gives the title the file's name by default", () => {
    expect(plan(file("GYM\\EDM Workout.mp3", "GYM", "🔥 Instrumental EDM Workout 🔥"))).toEqual(
      changes({ titleTag: "EDM Workout" }),
    );
  });

  it("counts a title as the file's name when it is the name a file of it would get", () => {
    expect(plan(file("News\\19.12 Who - What Now.mp3", "News", "19.12 Who | What: Now?"))).toEqual(
      changes({ titleTag: "19.12 Who - What Now" }),
    );
    expect(plan(file("News\\19.12 Who What Now.mp3", "News", "19.12 Who | What: Now?"))).toBeNull();
    expect(plan(file("News\\_NUL.mp3", "News", "NUL"))).toBeNull();
  });

  it("counts a long title as the file's name when the name is the title shortened", () => {
    const longTitle = Array.from({ length: 40 }, (_, index) => `word${index}`).join(" ");
    const fileName = `${longTitle.slice(0, 116).replace(/ \S*$/, "")}.mp3`;
    expect(plan(file(`News\\${fileName}`, "News", longTitle))).toBeNull();
  });

  it("tells letter case apart in titles, which MP3 players show as they are", () => {
    expect(plan(file("News\\Sleep.mp3", "News", "sleep"))).toEqual(changes({ titleTag: "Sleep" }));
  });

  it("renames the file to its title when the rule says so, keeping its extension", () => {
    const settings = { titleAndFileNameRule: "fileNameFromTitle" } as const;
    expect(plan(file("GYM\\EDM Workout.MP3", "GYM", "Workout: Mix 1"), settings)).toEqual(
      changes({ fileName: "Workout Mix 1.MP3" }),
    );
    // A title with nothing a file name can have gives no name
    expect(plan(file("GYM\\a.mp3", "GYM", "???"), settings)).toBeNull();
  });

  it("leaves the file when the rule says so", () => {
    expect(
      plan(file("GYM\\a.mp3", "GYM", "Something else"), { titleAndFileNameRule: "leave" }),
    ).toBeNull();
  });

  it("gives a file without a title its name as title only when switched on", () => {
    expect(plan(file("GYM\\a.mp3", "GYM", null))).toBeNull();
    expect(plan(file("GYM\\a.mp3", "GYM", null), { isUntitledFileGivenFileName: true })).toEqual(
      changes({ titleTag: "a" }),
    );
  });
});

describe("planFileChanges: files of other kinds and several changes", () => {
  it("changes no tags of a file other than MP3, but moves and renames it", () => {
    expect(plan(file("GYM\\a.m4a", null))).toBeNull();
    expect(plan(file("GYM\\a.m4a", "GYM", "Other"))).toBeNull();
    expect(plan(file("a.m4a", "GYM"))).toEqual(changes({ folderName: "GYM" }));
    expect(
      plan(file("GYM\\a.m4a", "GYM", "Other"), { titleAndFileNameRule: "fileNameFromTitle" }),
    ).toEqual(changes({ fileName: "Other.m4a" }));
  });

  it("plans the album's and the title's changes together", () => {
    expect(plan(file("Other\\x.mp3", "Health", "19.12 Sleep"))).toEqual(
      changes({ folderName: "Health", titleTag: "x" }),
    );
  });

  it("leaves nothing more to change once the planned changes are made", () => {
    const files = [
      file("הרב אללוף.mp3", "הרב אללוף", "שיעור"),
      file("Other\\Old\\x.mp3", "News: Today", "19.12 Who | What: Now?"),
      file("GYM\\a.mp3", null, null),
      file("GYM\\b.mp3", "Workout", "EDM"),
    ];
    const settingsList: Partial<Mp3LibraryOrganizingSettings>[] = [
      {},
      { folderAndAlbumRule: "tagWithFolderName", isUntitledFileGivenFileName: true },
      { titleAndFileNameRule: "fileNameFromTitle", isUntitledFileGivenFileName: true },
    ];
    for (const settings of settingsList) {
      for (const original of files) {
        const planned = plan(original, settings);
        const organized = planned === null ? original : applyChanges(original, planned);
        expect(plan(organized, settings)).toBeNull();
      }
    }
  });
});
