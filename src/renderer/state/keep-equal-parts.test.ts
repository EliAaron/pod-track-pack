import { describe, expect, it } from "vitest";
import { keepEqualParts } from "./keep-equal-parts";

/** Returns data with nothing of the given one's own objects in it, as each message brings it. */
function copy<TData>(data: TData): TData {
  return structuredClone(data);
}

const FILES = ["one", "two", "three", "four"].map((name) => ({ name, tags: { album: "News" } }));

describe("keepEqualParts", () => {
  it("returns the earlier data where nothing is different", () => {
    const before = { files: FILES, count: 4, folder: null };
    expect(keepEqualParts(before, copy(before))).toBe(before);
  });

  it("returns the new data, with the parts that didn't change as they were", () => {
    const before = { files: FILES, progress: { bytes: 1 } };
    const now = keepEqualParts(before, copy({ ...before, progress: { bytes: 2 } }));
    expect(now).toEqual({ files: FILES, progress: { bytes: 2 } });
    expect(now.files).toBe(before.files);
  });

  it("keeps the entries around one that changed", () => {
    const [first, second, ...others] = FILES;
    const now = keepEqualParts(FILES, copy([first, { ...second, name: "TWO" }, ...others]));
    expect(now).toEqual([first, { ...second, name: "TWO" }, ...others]);
    expect(now[0]).toBe(first);
    expect(now[1]?.tags).toBe(second?.tags);
    expect(now.slice(2).map((file, index) => file === others[index])).toEqual([true, true]);
  });

  it("keeps the entries before and after ones that joined", () => {
    const joined = { name: "new", tags: { album: "Health" } };
    const now = keepEqualParts(FILES, copy([FILES[0], joined, joined, ...FILES.slice(1)]));
    expect(now).toEqual([FILES[0], joined, joined, ...FILES.slice(1)]);
    expect(now[0]).toBe(FILES[0]);
    expect(now.slice(3).map((file, index) => file === FILES[index + 1])).toEqual([
      true,
      true,
      true,
    ]);
  });

  it("keeps the entries before and after one that left", () => {
    const now = keepEqualParts(FILES, copy([FILES[0], FILES[2], FILES[3]]));
    expect(now.map((file) => FILES.findIndex((earlier) => earlier === file))).toEqual([0, 2, 3]);
  });

  it("tells a field that is gone, that was added, or that lost its value", () => {
    expect(keepEqualParts({ name: "one", size: 1 }, { name: "one" })).toEqual({ name: "one" });
    expect(keepEqualParts({ name: "one" }, { name: "one", size: 1 })).toEqual({
      name: "one",
      size: 1,
    });
    expect(keepEqualParts({ name: "one", size: 1 }, { name: "one", size: null })).toEqual({
      name: "one",
      size: null,
    });
    expect("size" in keepEqualParts({ name: "one" }, { name: "one", size: undefined })).toBe(true);
  });

  it("takes data of another kind as it is", () => {
    expect(keepEqualParts(null, { name: "one" })).toEqual({ name: "one" });
    expect(keepEqualParts({ name: "one" }, null)).toBeNull();
    expect(keepEqualParts([1], { 0: 1 })).toEqual({ 0: 1 });
    expect(keepEqualParts(undefined, [])).toEqual([]);
  });

  it("changes neither of the two", () => {
    const before = copy(FILES);
    const now = copy([...FILES.slice(1), { name: "five", tags: { album: "News" } }]);
    keepEqualParts(before, now);
    expect(before).toEqual(FILES);
    expect(now).toEqual([...FILES.slice(1), { name: "five", tags: { album: "News" } }]);
  });
});
