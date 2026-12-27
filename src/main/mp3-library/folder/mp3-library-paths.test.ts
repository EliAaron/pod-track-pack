import { describe, expect, it } from "vitest";
import { joinDrivePath, resolveInsideFolder, splitDrivePath } from "./mp3-library-paths";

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
  const mp3LibraryFolderPath = "F:\\Podcasts";

  it("resolves a file inside the folder, also in a folder below it", () => {
    expect(resolveInsideFolder(mp3LibraryFolderPath, "Health\\2026-12-19 Sleep.mp3")).toBe(
      "F:\\Podcasts\\Health\\2026-12-19 Sleep.mp3",
    );
    expect(resolveInsideFolder(mp3LibraryFolderPath, "loose.mp3")).toBe("F:\\Podcasts\\loose.mp3");
  });

  it("accepts names that only begin with two dots", () => {
    expect(resolveInsideFolder(mp3LibraryFolderPath, "..and more\\file.mp3")).toBe(
      "F:\\Podcasts\\..and more\\file.mp3",
    );
  });

  it("refuses the folder itself", () => {
    expect(resolveInsideFolder(mp3LibraryFolderPath, "")).toBeNull();
    expect(resolveInsideFolder(mp3LibraryFolderPath, ".")).toBeNull();
    expect(resolveInsideFolder(mp3LibraryFolderPath, "Health\\..")).toBeNull();
  });

  it("refuses what leads out of the folder", () => {
    expect(resolveInsideFolder(mp3LibraryFolderPath, "..")).toBeNull();
    expect(resolveInsideFolder(mp3LibraryFolderPath, "..\\Music\\song.mp3")).toBeNull();
    expect(resolveInsideFolder(mp3LibraryFolderPath, "Health\\..\\..\\secret.txt")).toBeNull();
    expect(resolveInsideFolder(mp3LibraryFolderPath, "/Windows/win.ini")).toBeNull();
  });

  it("refuses a path with a drive of its own", () => {
    expect(resolveInsideFolder(mp3LibraryFolderPath, "C:\\Windows\\win.ini")).toBeNull();
    expect(resolveInsideFolder(mp3LibraryFolderPath, "F:\\Other\\file.mp3")).toBeNull();
  });

  it("refuses a folder whose name merely starts like the MP3 library's", () => {
    expect(resolveInsideFolder(mp3LibraryFolderPath, "..\\Podcasts2\\file.mp3")).toBeNull();
  });
});
