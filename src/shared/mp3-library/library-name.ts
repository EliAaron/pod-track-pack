/** The most letters that can be typed for an MP3 library's name, which shows in tabs and in the strip. */
export const MP3_LIBRARY_NAME_MAX_LENGTH = 40;

/**
 * Suggests a name for a new MP3 library: its folder's own, or the drive's (e.g. "Drive F") where the folder
 * is a drive itself; with a number after it where another library has that name.
 *
 * @param takenNames The other libraries' names.
 */
export function suggestMp3LibraryName(folderPath: string, takenNames: readonly string[]): string {
  const folderName = findFolderName(folderPath).slice(0, MP3_LIBRARY_NAME_MAX_LENGTH);
  const takenKeys = new Set(takenNames.map((name) => name.toLowerCase()));
  let name = folderName;
  for (let number = 2; takenKeys.has(name.toLowerCase()); number += 1) {
    name = `${folderName} ${number}`;
  }
  return name;
}

/** Returns a folder's own name: the last part of its path, or "Drive F" for "F:\". */
function findFolderName(folderPath: string): string {
  const lastPart = folderPath.split(/[\\/]/).findLast((part) => part !== "") ?? "";
  const driveLetter = /^([A-Za-z]):$/.exec(lastPart)?.[1];
  return driveLetter === undefined ? lastPart : `Drive ${driveLetter.toUpperCase()}`;
}
