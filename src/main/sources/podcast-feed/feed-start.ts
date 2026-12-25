/** What may come before the first element of an XML text: declarations, instructions, and comments. */
const BEFORE_FIRST_ELEMENT_PATTERN = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!doctype[^>]*>/gi;

/** Returns true when a text begins as a podcast feed does (it may be the first part of one). */
export function isFeedStart(textStart: string): boolean {
  return /^\s*<rss[\s>]/i.test(textStart.replace(BEFORE_FIRST_ELEMENT_PATTERN, ""));
}
