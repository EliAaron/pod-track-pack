import { describe, expect, it } from "vitest";
import { readTagEntries, replaceTagEntries } from "./drive-file-tags";

const NO_TAGS = { albumTag: null, titleTag: null, pageUrl: null };

/** Returns what is beside a file after its tags were written there, as Google Drive keeps it. */
function store(entries: Readonly<Record<string, string | null>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(entries).flatMap(([name, text]) => (text === null ? [] : [[name, text]])),
  );
}

describe("the tags beside a file in Google Drive", () => {
  it("are read as they were written", () => {
    const tags = {
      albumTag: "Health",
      titleTag: "שינה טובה: מה עוזר?",
      pageUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    };
    expect(readTagEntries(store(replaceTagEntries({}, tags)))).toEqual(tags);
  });

  it("are null where the file has none", () => {
    expect(replaceTagEntries({}, NO_TAGS)).toEqual({});
    expect(readTagEntries({})).toEqual(NO_TAGS);
  });

  it.each([
    ["English", "How to sleep better, and what to do when that doesn't work at all. ".repeat(6)],
    ["Hebrew", "איך לישון טוב יותר, ומה עושים כשזה לא עובד בכלל. ".repeat(8)],
    ["emojis", "😀👍🏽".repeat(60)],
    ["one long word", "a".repeat(900)],
    ["many spaces", `${"a ".repeat(200)}${" ".repeat(20)}b`],
  ])("go into several entries where they are long: %s", (_description, text) => {
    const titleTag = text.trim();
    const entries = store(replaceTagEntries({}, { ...NO_TAGS, titleTag }));
    expect(Object.keys(entries).length).toBeGreaterThan(1);
    for (const [name, part] of Object.entries(entries)) {
      expect(Buffer.byteLength(name) + Buffer.byteLength(part)).toBeLessThanOrEqual(124);
    }
    expect(readTagEntries(entries).titleTag).toBe(titleTag);
  });

  it("have no entry that begins or ends with a space", () => {
    const titleTag = "word ".repeat(100).trim();
    const entries = store(replaceTagEntries({}, { ...NO_TAGS, titleTag }));
    for (const part of Object.values(entries)) {
      expect(part).toBe(part.trim());
    }
  });

  it("are left out when they are too long for all the entries there are", () => {
    const tags = { ...NO_TAGS, albumTag: "Health", titleTag: "a".repeat(2000) };
    expect(replaceTagEntries({}, tags)).toEqual({ album: "Health" });
  });

  it("take away the entries of the tags before, and leave others alone", () => {
    const before = store(
      replaceTagEntries({}, { ...NO_TAGS, albumTag: "Health", titleTag: "a".repeat(300) }),
    );
    expect(Object.keys(before)).toEqual(["album", "title", "title2", "title3"]);
    expect(
      replaceTagEntries({ ...before, other: "kept" }, { ...NO_TAGS, titleTag: "Short" }),
    ).toEqual({ album: null, title: "Short", title2: null, title3: null });
  });
});
