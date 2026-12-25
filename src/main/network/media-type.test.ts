import { describe, expect, it } from "vitest";
import { getUsualExtension, isTextType, readMediaType } from "./media-type";

describe("readMediaType", () => {
  it("reads the type alone, in small letters", () => {
    expect(readMediaType("Text/HTML; charset=UTF-8")).toBe("text/html");
    expect(readMediaType(" application/zip ")).toBe("application/zip");
    expect(readMediaType(null)).toBe("");
  });
});

describe("isTextType", () => {
  it("tells texts, those written in XML too", () => {
    expect(isTextType("text/plain")).toBe(true);
    expect(isTextType("application/rss+xml")).toBe(true);
    expect(isTextType("application/xml")).toBe(true);
    expect(isTextType("application/zip")).toBe(false);
    expect(isTextType("")).toBe(false);
  });
});

describe("getUsualExtension", () => {
  it("returns the extension people know the type by", () => {
    expect(getUsualExtension("application/pdf")).toBe(".pdf");
    expect(getUsualExtension("audio/mpeg")).toBe(".mp3");
    expect(getUsualExtension("application/vnd.microsoft.portable-executable")).toBe(".exe");
  });

  it("returns none for a type that doesn't say what the file is", () => {
    expect(getUsualExtension("application/octet-stream")).toBe("");
    expect(getUsualExtension("application/force-download")).toBe("");
    expect(getUsualExtension("")).toBe("");
  });
});
