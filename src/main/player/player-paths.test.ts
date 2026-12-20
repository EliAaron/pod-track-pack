import { describe, expect, it } from "vitest";
import {
  areFoldersApart,
  isBelowFolder,
  joinDrivePath,
  resolveInsideFolder,
  splitDrivePath,
} from "./player-paths";

describe("splitDrivePath", () => {
  it("splits a folder on a drive into its letter and its path below the drive", () => {
    expect(splitDrivePath("F:\\Podcasts")).toEqual({
      driveLetter: "F",
      pathBelowDrive: "Podcasts",
    });
    expect(splitDrivePath("f:\\Music\\Podcasts\\")).toEqual({
      driveLetter: "F",
      pathBelowDrive: "Music\\Podcasts",
    });
  });

  it("gives an empty path for the drive itself", () => {
    expect(splitDrivePath("G:\\")).toEqual({ driveLetter: "G", pathBelowDrive: "" });
  });

  it("keeps Hebrew folder names as they are", () => {
    expect(splitDrivePath("E:\\פודקאסטים\\חדשות")).toEqual({
      driveLetter: "E",
      pathBelowDrive: "פודקאסטים\\חדשות",
    });
  });

  it("refuses what is not on a drive with a letter", () => {
    expect(splitDrivePath("\\\\server\\share\\Podcasts")).toBeNull();
    expect(splitDrivePath("Podcasts")).toBeNull();
    expect(splitDrivePath("")).toBeNull();
  });
});

describe("joinDrivePath", () => {
  it("puts a path below a drive letter", () => {
    expect(joinDrivePath("F", "Music\\Podcasts")).toBe("F:\\Music\\Podcasts");
    expect(joinDrivePath("F", "")).toBe("F:\\");
  });

  it("gives back what splitDrivePath took apart, on any drive", () => {
    const { pathBelowDrive } = splitDrivePath("F:\\Music\\Podcasts") ?? { pathBelowDrive: "" };
    expect(joinDrivePath("H", pathBelowDrive)).toBe("H:\\Music\\Podcasts");
  });
});

describe("resolveInsideFolder", () => {
  const playerFolderPath = "F:\\Podcasts";

  it("resolves a file inside the folder, also in a folder below it", () => {
    expect(resolveInsideFolder(playerFolderPath, "Health\\2026-12-19 Sleep.mp3")).toBe(
      "F:\\Podcasts\\Health\\2026-12-19 Sleep.mp3",
    );
    expect(resolveInsideFolder(playerFolderPath, "loose.mp3")).toBe("F:\\Podcasts\\loose.mp3");
  });

  it("accepts names that only begin with two dots", () => {
    expect(resolveInsideFolder(playerFolderPath, "..and more\\file.mp3")).toBe(
      "F:\\Podcasts\\..and more\\file.mp3",
    );
  });

  it("refuses the folder itself", () => {
    expect(resolveInsideFolder(playerFolderPath, "")).toBeNull();
    expect(resolveInsideFolder(playerFolderPath, ".")).toBeNull();
    expect(resolveInsideFolder(playerFolderPath, "Health\\..")).toBeNull();
  });

  it("refuses what leads out of the folder", () => {
    expect(resolveInsideFolder(playerFolderPath, "..")).toBeNull();
    expect(resolveInsideFolder(playerFolderPath, "..\\Music\\song.mp3")).toBeNull();
    expect(resolveInsideFolder(playerFolderPath, "Health\\..\\..\\secret.txt")).toBeNull();
    expect(resolveInsideFolder(playerFolderPath, "/Windows/win.ini")).toBeNull();
  });

  it("refuses a path with a drive of its own", () => {
    expect(resolveInsideFolder(playerFolderPath, "C:\\Windows\\win.ini")).toBeNull();
    expect(resolveInsideFolder(playerFolderPath, "F:\\Other\\file.mp3")).toBeNull();
  });

  it("refuses a folder whose name merely starts like the player's", () => {
    expect(resolveInsideFolder(playerFolderPath, "..\\Podcasts2\\file.mp3")).toBeNull();
  });
});

describe("isBelowFolder", () => {
  it("is true for what lies in the folder, at any depth and in any letter case", () => {
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts\\Health")).toBe(true);
    expect(isBelowFolder("F:\\Podcasts", "f:\\podcasts\\Health\\2026")).toBe(true);
  });

  it("is false for the folder itself, the folders above it, and other folders", () => {
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts\\")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "F:\\")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "F:\\Podcasts2")).toBe(false);
    expect(isBelowFolder("F:\\Podcasts", "G:\\Podcasts\\Health")).toBe(false);
  });
});

describe("areFoldersApart", () => {
  it("is true for folders that have nothing to do with each other", () => {
    expect(areFoldersApart("F:\\Podcasts", "C:\\Users\\me\\Music\\PodTrackPack")).toBe(true);
    expect(areFoldersApart("C:\\Trial\\Player", "C:\\Trial\\Waiting")).toBe(true);
    expect(areFoldersApart("C:\\Trial\\Player", "C:\\Trial\\Player2")).toBe(true);
  });

  it("is false for the same folder, however it is written", () => {
    expect(areFoldersApart("C:\\Trial\\Player", "C:\\Trial\\Player")).toBe(false);
    expect(areFoldersApart("C:\\Trial\\Player", "c:\\trial\\player\\")).toBe(false);
  });

  it("is false when one lies inside the other, either way round", () => {
    expect(areFoldersApart("C:\\Music", "C:\\Music\\PodTrackPack")).toBe(false);
    expect(areFoldersApart("C:\\Music\\PodTrackPack\\Player", "C:\\Music\\PodTrackPack")).toBe(
      false,
    );
    expect(areFoldersApart("F:\\", "F:\\Podcasts")).toBe(false);
  });
});
