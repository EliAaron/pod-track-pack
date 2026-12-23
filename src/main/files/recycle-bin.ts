import { shell } from "electron";

/**
 * Moves files to Windows' Recycle Bin, one after the other. Returns how many couldn't be moved (e.g. one
 * another program holds open).
 */
export async function moveToRecycleBin(filePaths: readonly string[]): Promise<number> {
  let notMovedCount = 0;
  for (const filePath of filePaths) {
    try {
      await shell.trashItem(filePath);
    } catch (error) {
      notMovedCount++;
      console.warn(`"${filePath}" could not be moved to the Recycle Bin.`, error);
    }
  }
  return notMovedCount;
}
