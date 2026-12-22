import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { APP_NAME } from "@shared/app-info/app-name";
import { isPlainObject } from "@shared/json/plain-object";

/**
 * The name of the small file the app puts into the MP3 library's folder, to know the folder by. It keeps
 * the name it had before the MP3 library had its name, so folders marked then are still found.
 */
export const MP3_LIBRARY_MARKER_FILE_NAME = `.${APP_NAME.toLowerCase()}-player.json`;

/** Returns the id in a folder's marker file, or null when the folder has no marker that can be read. */
export async function readMp3LibraryMarkerId(folderPath: string): Promise<string | null> {
  try {
    const markerText = await readFile(join(folderPath, MP3_LIBRARY_MARKER_FILE_NAME), "utf-8");
    const marker: unknown = JSON.parse(markerText);
    return isPlainObject(marker) && typeof marker.markerId === "string" && marker.markerId !== ""
      ? marker.markerId
      : null;
  } catch {
    return null;
  }
}

/**
 * Marks a folder as the MP3 library's and returns its marker's id: the one it already carries (so choosing
 * the same folder again changes nothing), otherwise a new one, written now. Fails when the folder can't
 * be written to.
 */
export async function markMp3LibraryFolder(folderPath: string): Promise<string> {
  const existingMarkerId = await readMp3LibraryMarkerId(folderPath);
  if (existingMarkerId !== null) {
    return existingMarkerId;
  }
  const markerId = randomUUID();
  const marker = {
    markerId,
    note: `${APP_NAME} knows this MP3 library by this file. Without it, the folder has to be chosen again.`,
  };
  await writeFile(
    join(folderPath, MP3_LIBRARY_MARKER_FILE_NAME),
    JSON.stringify(marker, null, 2),
    "utf-8",
  );
  return markerId;
}
