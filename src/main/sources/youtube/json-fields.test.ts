import { describe, expect, it } from "vitest";
import { parseJsonText, readNumberField, readTextField, toIsoTime } from "./json-fields";

describe("readTextField", () => {
  it("returns a text, trimmed", () => {
    expect(readTextField({ title: "  Me at the zoo \n" }, "title")).toBe("Me at the zoo");
  });

  it("returns null for a field that is missing, empty, or not a text", () => {
    expect(readTextField({}, "title")).toBeNull();
    expect(readTextField({ title: "   " }, "title")).toBeNull();
    expect(readTextField({ title: 42 }, "title")).toBeNull();
    expect(readTextField({ title: null }, "title")).toBeNull();
  });
});

describe("readNumberField", () => {
  it("returns a number, a zero too", () => {
    expect(readNumberField({ duration: 19.5 }, "duration")).toBe(19.5);
    expect(readNumberField({ duration: 0 }, "duration")).toBe(0);
  });

  it("returns null for a field that is missing or not a number", () => {
    expect(readNumberField({}, "duration")).toBeNull();
    expect(readNumberField({ duration: "19" }, "duration")).toBeNull();
    expect(readNumberField({ duration: null }, "duration")).toBeNull();
    expect(readNumberField({ duration: Number.NaN }, "duration")).toBeNull();
  });
});

describe("toIsoTime", () => {
  it("returns a time given in seconds since 1970 as ISO time", () => {
    expect(toIsoTime(1114313512)).toBe("2005-04-24T03:31:52.000Z");
  });

  it("returns null for no time", () => {
    expect(toIsoTime(null)).toBeNull();
  });
});

describe("parseJsonText", () => {
  it("returns a text's JSON value", () => {
    expect(parseJsonText('{"id": "jNQXAC9IVRw", "duration": 19}')).toEqual({
      id: "jNQXAC9IVRw",
      duration: 19,
    });
    expect(parseJsonText("null")).toBeNull();
  });

  it("returns undefined for a text that is not JSON", () => {
    expect(parseJsonText("[download] Downloading playlist")).toBeUndefined();
    expect(parseJsonText("")).toBeUndefined();
  });
});
