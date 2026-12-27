import { describe, expect, it } from "vitest";
import { readDriveFolderId, writeDriveFolderLink } from "./drive-links";

const FOLDER_ID = "1aB-c_D2eF3gH4iJ5kL6mN7oP8qR9sT0u";

describe("readDriveFolderId", () => {
  it.each([
    ["as the app writes it", writeDriveFolderLink(FOLDER_ID)],
    [
      "as Google Drive copies it",
      `https://drive.google.com/drive/folders/${FOLDER_ID}?usp=sharing`,
    ],
    ["of one of several accounts", `https://drive.google.com/drive/u/1/folders/${FOLDER_ID}`],
    ["from a phone", `https://drive.google.com/drive/mobile/folders/${FOLDER_ID}?usp=drive_link`],
    ["without https", `drive.google.com/drive/folders/${FOLDER_ID}`],
    ["in the older form", `https://drive.google.com/open?id=${FOLDER_ID}`],
    [
      "in the older form, with more in it",
      `https://drive.google.com/folderview?usp=sharing&id=${FOLDER_ID}`,
    ],
    [
      "in a message",
      `Podcasts for you: https://drive.google.com/drive/folders/${FOLDER_ID}\nEnjoy`,
    ],
  ])("reads a folder's link %s", (_form, link) => {
    expect(readDriveFolderId(link)).toBe(FOLDER_ID);
  });

  it.each([
    `https://drive.google.com/file/d/${FOLDER_ID}/view?usp=sharing`,
    `https://docs.google.com/document/d/${FOLDER_ID}/edit`,
  ])("tells a file's link apart: %s", (link) => {
    expect(() => readDriveFolderId(link)).toThrow("This link leads to a file, not a folder.");
  });

  it.each([
    "",
    "https://example.org/drive/folders/",
    "https://www.youtube.com/watch?v=abc",
    "https://drive.google.com/drive/my-drive",
  ])("refuses anything else: %s", (link) => {
    expect(() => readDriveFolderId(link)).toThrow("This isn't a link to a Google Drive folder.");
  });
});
