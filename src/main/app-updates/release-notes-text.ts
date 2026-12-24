import type { UpdateInfo } from "electron-updater";

/** The few signs written as entities in GitHub's release notes, and what they stand for. */
const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

/**
 * A release's notes as plain text, for the pages to show: GitHub's are HTML (its Markdown, made into a
 * page), so list items become lines starting with "•", other tags go, and entities become their signs.
 * Notes of several versions (an update across several) come one after another.
 */
export function readReleaseNotesText(releaseNotes: UpdateInfo["releaseNotes"]): string {
  if (!releaseNotes) {
    return "";
  }
  const html =
    typeof releaseNotes === "string"
      ? releaseNotes
      : releaseNotes.map((note) => `<p>${note.version}</p>${note.note ?? ""}`).join("");
  return html
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<(br|\/p|\/h\d|\/ul|\/ol)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&[#\w]+;/g, (entity) => HTML_ENTITIES[entity] ?? entity)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
