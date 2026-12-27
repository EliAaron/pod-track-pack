import { describe, expect, it } from "vitest";
import { findFreeLibraryName, nameLibraryByFolder } from "./library-name";

describe("nameLibraryByFolder", () => {
  it("takes the folder's own name", () => {
    expect(nameLibraryByFolder("F:\\Music\\Podcasts")).toBe("Podcasts");
    expect(nameLibraryByFolder("F:\\Podcasts\\")).toBe("Podcasts");
    expect(nameLibraryByFolder("\\\\server\\share\\פודקאסטים")).toBe("פודקאסטים");
  });

  it("names a drive by its letter", () => {
    expect(nameLibraryByFolder("f:\\")).toBe("Drive F");
  });

  it("gives no name without a folder", () => {
    expect(nameLibraryByFolder("")).toBe("");
  });
});

describe("findFreeLibraryName", () => {
  it("takes the wanted name where no library has it", () => {
    expect(findFreeLibraryName("Podcasts", [])).toBe("Podcasts");
    expect(findFreeLibraryName("Podcasts", ["MP3 player", "Podcasts 2"])).toBe("Podcasts");
  });

  it("adds the first free number to a name that is taken, whatever its capital letters", () => {
    expect(findFreeLibraryName("Podcasts", ["PODCASTS"])).toBe("Podcasts 2");
    expect(findFreeLibraryName("Podcasts", ["Podcasts", "Podcasts 2"])).toBe("Podcasts 3");
  });

  it("cuts a very long name", () => {
    expect(findFreeLibraryName("a".repeat(60), [])).toBe("a".repeat(40));
  });
});
