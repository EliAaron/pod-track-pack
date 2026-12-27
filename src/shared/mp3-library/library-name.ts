/** The most letters that can be typed for an MP3 library's name, which shows in tabs and in the strip. */
export const MP3_LIBRARY_NAME_MAX_LENGTH = 40;

/**
 * Returns the name a folder gives the MP3 library in it: its own, i.e. the last part of its path, or the
 * drive's (e.g. "Drive F") where the folder is a drive itself; empty for no folder.
 */
export function nameLibraryByFolder(folderPath: string): string {
  const lastPart = folderPath.split(/[\\/]/).findLast((part) => part !== "") ?? "";
  const driveLetter = /^([A-Za-z]):$/.exec(lastPart)?.[1];
  return driveLetter === undefined ? lastPart : `Drive ${driveLetter.toUpperCase()}`;
}

/**
 * Returns a name for a new MP3 library: the wanted one, cut where it is too long, with a number after it
 * where another library has that name.
 *
 * @param takenNames The other libraries' names.
 */
export function findFreeLibraryName(wantedName: string, takenNames: readonly string[]): string {
  const shortName = wantedName.slice(0, MP3_LIBRARY_NAME_MAX_LENGTH);
  const takenKeys = new Set(takenNames.map((name) => name.toLowerCase()));
  let name = shortName;
  for (let number = 2; takenKeys.has(name.toLowerCase()); number += 1) {
    name = `${shortName} ${number}`;
  }
  return name;
}
