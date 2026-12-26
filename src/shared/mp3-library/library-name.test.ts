import { describe, expect, it } from "vitest";
import { suggestMp3LibraryName } from "./library-name";

describe("suggestMp3LibraryName", () => {
  it("takes the folder's own name", () => {
    expect(suggestMp3LibraryName("F:\\Music\\Podcasts", [])).toBe("Podcasts");
    expect(suggestMp3LibraryName("F:\\Podcasts\\", [])).toBe("Podcasts");
    expect(suggestMp3LibraryName("\\\\server\\share\\פודקאסטים", [])).toBe("פודקאסטים");
  });

  it("names a drive by its letter", () => {
    expect(suggestMp3LibraryName("f:\\", [])).toBe("Drive F");
  });

  it("adds the first free number to a name that is taken, whatever its capital letters", () => {
    expect(suggestMp3LibraryName("F:\\Podcasts", ["PODCASTS"])).toBe("Podcasts 2");
    expect(suggestMp3LibraryName("F:\\Podcasts", ["Podcasts", "Podcasts 2"])).toBe("Podcasts 3");
  });

  it("cuts a very long folder name", () => {
    expect(suggestMp3LibraryName(`F:\\${"a".repeat(60)}`, [])).toBe("a".repeat(40));
  });
});
