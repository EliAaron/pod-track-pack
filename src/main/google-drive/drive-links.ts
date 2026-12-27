import { PlainFailure } from "../failures/plain-failure";

/** A folder's link, as Google Drive's page and its app on a phone give it. */
const FOLDER_LINK = /drive\.google\.com\/(?:[^\s?]*\/)?folders\/([\w-]+)/i;

/** An older form, which the links of folders and of files have alike. */
const ITEM_LINK = /drive\.google\.com\/(?:open|folderview)\?(?:\S*&)?id=([\w-]+)/i;

/** The link of a single file, or of one of Google's own documents. */
const FILE_LINK = /(?:drive|docs)\.google\.com\/(?:[^\s?]*\/)?d\/[\w-]+/i;

/** Returns the page that shows a folder of Google Drive in a browser: its link, for whoever it is shared with. */
export function writeDriveFolderLink(folderId: string): string {
  return `https://drive.google.com/drive/folders/${folderId}`;
}

/**
 * Reads the id of the folder that a link leads to, also from a text with the link in it (e.g. the message it
 * was sent with). Fails plainly where there is no link to a folder in Google Drive.
 */
export function readDriveFolderId(linkText: string): string {
  const folderId = (FOLDER_LINK.exec(linkText) ?? ITEM_LINK.exec(linkText))?.[1];
  if (folderId === undefined) {
    throw new PlainFailure(
      FILE_LINK.test(linkText)
        ? "This link leads to a file, not a folder."
        : "This isn't a link to a Google Drive folder.",
    );
  }
  return folderId;
}
