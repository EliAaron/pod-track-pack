import { describe, expect, it } from "vitest";
import { removeAddressQuery } from "./address-text";

describe("removeAddressQuery", () => {
  it("removes the query and the fragment", () => {
    expect(removeAddressQuery("https://example.com/a/file.mp3?x=1&y=2#t=30")).toBe(
      "https://example.com/a/file.mp3",
    );
    expect(removeAddressQuery("https://example.com/a/file.mp3#t=30")).toBe(
      "https://example.com/a/file.mp3",
    );
  });

  it("leaves an address without them as it is", () => {
    expect(removeAddressQuery("https://example.com/a/file.mp3")).toBe(
      "https://example.com/a/file.mp3",
    );
  });
});
