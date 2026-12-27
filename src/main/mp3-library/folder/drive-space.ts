import { statfs } from "node:fs/promises";
import type { StorageSpace } from "../library-kind";

/**
 * Returns the free and the whole space of the drive a folder is on, or null when it can't be read (e.g.
 * the drive was just unplugged).
 */
export async function readDriveSpace(folderPath: string): Promise<StorageSpace | null> {
  try {
    const drive = await statfs(folderPath);
    return { freeBytes: drive.bavail * drive.bsize, totalBytes: drive.blocks * drive.bsize };
  } catch {
    return null;
  }
}
