import { win32 } from "node:path";

// How folders lie to each other, by Windows' own rules for paths (wherever the code runs).

/** Returns true when a path lies below a folder (the folder itself doesn't lie below itself). */
export function isBelowFolder(folderPath: string, path: string): boolean {
  const pathFromFolder = win32.relative(folderPath, path);
  return (
    pathFromFolder.length > 0 &&
    pathFromFolder !== ".." &&
    !pathFromFolder.startsWith(`..${win32.sep}`) &&
    !win32.isAbsolute(pathFromFolder)
  );
}

/** Returns true when a path is the folder itself, however it is written, or lies below it. */
export function isFolderOrBelow(folderPath: string, path: string): boolean {
  return win32.relative(folderPath, path) === "" || isBelowFolder(folderPath, path);
}

/** Returns true when two folders are different ones and neither lies inside the other. */
export function areFoldersApart(firstFolderPath: string, secondFolderPath: string): boolean {
  return (
    !isFolderOrBelow(firstFolderPath, secondFolderPath) &&
    !isBelowFolder(secondFolderPath, firstFolderPath)
  );
}
