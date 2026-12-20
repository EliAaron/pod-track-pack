// A feed's host can say "not changed" instead of sending the whole feed again, when the request names
// what the last answer was: its version mark ("ETag") and its time of last change.

/**
 * What is kept of a feed's answer for the next request: the answer's version mark and its time of last
 * change, each where the answer had one.
 */
export type FeedListState = Record<string, string>;

const LIST_STATE_KEYS = { versionMark: "etag", lastModified: "lastModified" } as const;

/**
 * What a common server program (Apache) adds to the version mark of an answer it sends compressed. It
 * then doesn't know the mark when it gets it back, only the mark without this ending.
 */
const COMPRESSED_MARK_ENDING_PATTERN = /-gzip(?="$)/;

/** Returns what to keep of a feed's answer, from its "ETag" and "Last-Modified" headers. */
export function createFeedListState(
  versionMark: string | null,
  lastModified: string | null,
): FeedListState {
  return {
    ...(versionMark ? { [LIST_STATE_KEYS.versionMark]: versionMark } : {}),
    ...(lastModified ? { [LIST_STATE_KEYS.lastModified]: lastModified } : {}),
  };
}

/** Returns the request headers that ask for the feed only if it changed since the kept answer. */
export function createFeedConditionHeaders(
  listState: Readonly<FeedListState>,
): Record<string, string> {
  const versionMark = listState[LIST_STATE_KEYS.versionMark];
  const lastModified = listState[LIST_STATE_KEYS.lastModified];
  return {
    ...(versionMark ? { "if-none-match": listVersionMarks(versionMark) } : {}),
    ...(lastModified ? { "if-modified-since": lastModified } : {}),
  };
}

/** Returns a version mark as the host may know it: as it was given, and without the compression's ending. */
function listVersionMarks(versionMark: string): string {
  const uncompressedMark = versionMark.replace(COMPRESSED_MARK_ENDING_PATTERN, "");
  return uncompressedMark === versionMark ? versionMark : `${versionMark}, ${uncompressedMark}`;
}
