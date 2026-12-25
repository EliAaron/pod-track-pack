import { statfs } from "node:fs/promises";

/** How much room a drive has. */
export interface DriveSpace {
  freeBytes: number;
  totalBytes: number;
}

/**
 * Returns the free and the whole space of the drive a folder is on, or null when it can't be read (e.g.
 * the drive was just unplugged).
 */
export async function readDriveSpace(folderPath: string): Promise<DriveSpace | null> {
  try {
    const drive = await statfs(folderPath);
    return { freeBytes: drive.bavail * drive.bsize, totalBytes: drive.blocks * drive.bsize };
  } catch {
    return null;
  }
}
