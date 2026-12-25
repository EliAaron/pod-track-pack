import { describe, expect, it } from "vitest";
import { isWebPageAnswer } from "./web-page-answer";

describe("isWebPageAnswer", () => {
  it("tells a web page by its type, however it is written", () => {
    expect(isWebPageAnswer({ contentType: "text/html", contentDisposition: null })).toBe(true);
    expect(
      isWebPageAnswer({ contentType: "Text/HTML; charset=UTF-8", contentDisposition: "inline" }),
    ).toBe(true);
    expect(
      isWebPageAnswer({ contentType: "application/xhtml+xml", contentDisposition: null }),
    ).toBe(true);
  });

  it("takes a page that its server marks as a file for a file", () => {
    expect(
      isWebPageAnswer({
        contentType: "text/html",
        contentDisposition: 'attachment; filename="report.html"',
      }),
    ).toBe(false);
  });

  it("takes anything else for a file", () => {
    expect(isWebPageAnswer({ contentType: "application/zip", contentDisposition: null })).toBe(
      false,
    );
    expect(isWebPageAnswer({ contentType: null, contentDisposition: null })).toBe(false);
  });
});
