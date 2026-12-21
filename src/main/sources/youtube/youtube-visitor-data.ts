/**
 * Where a YouTube page names the visitor it was made for: a token YouTube gives every visitor, which its
 * player asks for before it gives a video's sound and picture.
 */
const VISITOR_DATA_PATTERN = /"VISITOR_DATA"\s*:\s*"([\w%=-]+)"/;

/** Returns the visitor token a YouTube page carries; null when it carries none. */
export function readVisitorData(pageText: string): string | null {
  return VISITOR_DATA_PATTERN.exec(pageText)?.[1] ?? null;
}
