import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { APP_NAME } from "@shared/app-info/app-name";
import { isPlainObject } from "@shared/json/plain-object";

/** The name of the small file the app puts into the player's folder, to know the folder by. */
export const PLAYER_MARKER_FILE_NAME = `.${APP_NAME.toLowerCase()}-player.json`;

/** Returns the id in a folder's marker file, or null when the folder has no marker that can be read. */
export async function readPlayerMarkerId(folderPath: string): Promise<string | null> {
  try {
    const markerText = await readFile(join(folderPath, PLAYER_MARKER_FILE_NAME), "utf-8");
    const marker: unknown = JSON.parse(markerText);
    return isPlainObject(marker) && typeof marker.markerId === "string" && marker.markerId !== ""
      ? marker.markerId
      : null;
  } catch {
    return null;
  }
}

/**
 * Marks a folder as the player's and returns its marker's id: the one it already carries (so choosing
 * the same folder again changes nothing), otherwise a new one, written now. Fails when the folder can't
 * be written to.
 */
export async function markPlayerFolder(folderPath: string): Promise<string> {
  const existingMarkerId = await readPlayerMarkerId(folderPath);
  if (existingMarkerId !== null) {
    return existingMarkerId;
  }
  const markerId = randomUUID();
  const marker = {
    markerId,
    note: `${APP_NAME} knows this player by this file. Without it, the folder has to be chosen again.`,
  };
  await writeFile(
    join(folderPath, PLAYER_MARKER_FILE_NAME),
    JSON.stringify(marker, null, 2),
    "utf-8",
  );
  return markerId;
}
