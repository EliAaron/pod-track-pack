import { describe, expect, it } from "vitest";
import type { DriveItem } from "../../google-drive/drive-item";
import { placeDriveFiles } from "./drive-file-paths";

const LIBRARY_FOLDER_ID = "library";

/** Creates a file or a folder in the library's folder, unless said otherwise. */
function createItem(id: string, name: string, changes: Partial<DriveItem> = {}): DriveItem {
  return {
    id,
    name,
    isFolder: false,
    sizeBytes: 1,
    md5: null,
    createdAtMilliseconds: 0,
    modifiedAtMilliseconds: 0,
    isTrashed: false,
    parentIds: [LIBRARY_FOLDER_ID],
    properties: {},
    ...changes,
  };
}

function createFolder(id: string, name: string, parentId = LIBRARY_FOLDER_ID): DriveItem {
  return createItem(id, name, { isFolder: true, parentIds: [parentId] });
}

/** Returns the paths of files by their ids. */
function placeFiles(folders: DriveItem[], files: DriveItem[]): Record<string, string> {
  const places = placeDriveFiles(LIBRARY_FOLDER_ID, { folders, files });
  return Object.fromEntries(places.files.map(({ item, relativePath }) => [item.id, relativePath]));
}

describe("placeDriveFiles", () => {
  it("gives a file the path of the folders it lies in", () => {
    const folders = [createFolder("health", "Health"), createFolder("old", "Old", "health")];
    expect(
      placeFiles(folders, [
        createItem("sleep", "Sleep.mp3", { parentIds: ["health"] }),
        createItem("food", "אוכל.mp3", { parentIds: ["old"] }),
        createItem("loose", "Loose.mp3"),
      ]),
    ).toEqual({
      sleep: "Health\\Sleep.mp3",
      food: "Health\\Old\\אוכל.mp3",
      loose: "Loose.mp3",
    });
  });

  it("leaves out what lies in none of the library's folders", () => {
    expect(
      placeFiles([], [createItem("other", "Other.mp3", { parentIds: ["elsewhere"] })]),
    ).toEqual({});
  });

  it("changes only names that Windows doesn't take", () => {
    const folders = [createFolder("question", "Why? Because"), createFolder("dots", "Health...")];
    expect(
      placeFiles(folders, [
        createItem("quoted", 'The "Best" 1/2.mp3', { parentIds: ["question"] }),
        createItem("kept", "Two  spaces.mp3", { parentIds: ["dots"] }),
        createItem("device", "NUL.mp3"),
      ]),
    ).toEqual({
      quoted: "Why Because\\The 'Best' 1 2.mp3",
      kept: "Health\\Two  spaces.mp3",
      device: "_NUL.mp3",
    });
  });

  it("keeps the extension of a name that is too long", () => {
    const { long } = placeFiles([], [createItem("long", `${"word ".repeat(80)}.mp3`)]);
    expect(long).toMatch(/word\.mp3$/);
    expect(long?.length).toBeLessThanOrEqual(124);
  });

  it("numbers files of one name, the oldest keeping it, whatever the order they are listed in", () => {
    const [older, newer, newest] = [1, 2, 3].map((createdAtMilliseconds) =>
      createItem(
        `file${createdAtMilliseconds}`,
        createdAtMilliseconds === 2 ? "SLEEP.mp3" : "Sleep.mp3",
        {
          createdAtMilliseconds,
        },
      ),
    ) as [DriveItem, DriveItem, DriveItem];
    expect(placeFiles([], [newest, newer, older])).toEqual({
      file1: "Sleep.mp3",
      file2: "SLEEP (2).mp3",
      file3: "Sleep (3).mp3",
    });
  });

  it("counts folders of one name as one, whose files go into the first", () => {
    const folders = [createFolder("first", "Health"), createFolder("second", "HEALTH")];
    const files = [
      createItem("sleep", "Sleep.mp3", { parentIds: ["second"] }),
      createItem("food", "Food.mp3", { parentIds: ["first"] }),
    ];
    expect(placeFiles(folders, files)).toEqual({
      sleep: "HEALTH\\Sleep.mp3",
      food: "Health\\Food.mp3",
    });
    const { folderIdsByPathKey } = placeDriveFiles(LIBRARY_FOLDER_ID, { folders, files });
    expect([...folderIdsByPathKey]).toEqual([["health", "first"]]);
  });
});
