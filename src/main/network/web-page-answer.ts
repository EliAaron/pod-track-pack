import { readContentDisposition } from "./content-disposition";
import { readMediaType } from "./media-type";

/** The types web pages are sent as. */
const WEB_PAGE_TYPES: ReadonlySet<string> = new Set(["text/html", "application/xhtml+xml"]);

/** What an answer's headers say of what it brings. */
interface AnswerHeaders {
  contentType: string | null;
  contentDisposition: string | null;
}

/**
 * Returns true for an answer that brings a web page to look at, not a file to save: a page that its
 * server doesn't mark as a file.
 */
export function isWebPageAnswer({ contentType, contentDisposition }: AnswerHeaders): boolean {
  return (
    WEB_PAGE_TYPES.has(readMediaType(contentType)) &&
    !readContentDisposition(contentDisposition).isAttachment
  );
}
