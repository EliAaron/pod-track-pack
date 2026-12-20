import { describe, expect, it } from "vitest";
import { createFeedConditionHeaders, createFeedListState } from "./feed-conditions";

const LAST_MODIFIED = "Sat, 19 Dec 2026 15:00:00 GMT";

describe("createFeedListState", () => {
  it("keeps the version mark and the time of last change", () => {
    expect(createFeedListState('"abc123"', LAST_MODIFIED)).toEqual({
      etag: '"abc123"',
      lastModified: LAST_MODIFIED,
    });
  });

  it("keeps only what the answer had", () => {
    expect(createFeedListState(null, LAST_MODIFIED)).toEqual({ lastModified: LAST_MODIFIED });
    expect(createFeedListState('"abc123"', null)).toEqual({ etag: '"abc123"' });
    expect(createFeedListState(null, null)).toEqual({});
    expect(createFeedListState("", "")).toEqual({});
  });
});

describe("createFeedConditionHeaders", () => {
  it("asks by the version mark and by the time of last change", () => {
    expect(createFeedConditionHeaders(createFeedListState('"abc123"', LAST_MODIFIED))).toEqual({
      "if-none-match": '"abc123"',
      "if-modified-since": LAST_MODIFIED,
    });
  });

  it("asks without conditions when nothing was kept", () => {
    expect(createFeedConditionHeaders({})).toEqual({});
  });

  it("asks only by what was kept", () => {
    expect(createFeedConditionHeaders({ lastModified: LAST_MODIFIED })).toEqual({
      "if-modified-since": LAST_MODIFIED,
    });
  });

  it("names a compressed answer's mark also without the compression's ending", () => {
    expect(createFeedConditionHeaders({ etag: '"9b0f9-66308c6f76682-gzip"' })).toEqual({
      "if-none-match": '"9b0f9-66308c6f76682-gzip", "9b0f9-66308c6f76682"',
    });
    expect(createFeedConditionHeaders({ etag: 'W/"9b0f9-gzip"' })).toEqual({
      "if-none-match": 'W/"9b0f9-gzip", W/"9b0f9"',
    });
  });

  it("leaves a mark that only has the ending's letters inside it", () => {
    expect(createFeedConditionHeaders({ etag: '"a-gzip-b"' })).toEqual({
      "if-none-match": '"a-gzip-b"',
    });
  });
});
