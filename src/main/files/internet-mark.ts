import { writeFile } from "node:fs/promises";

/** The part of a file, beside its content, that Windows reads the mark from. */
const MARK_STREAM_NAME = "Zone.Identifier";

/** Windows' number for what comes from the internet. */
const INTERNET_ZONE_ID = 3;

/**
 * Marks a file as one that came from the internet, as browsers mark what they download, so Windows warns
 * before an unknown program is started. The mark goes with the file when it is moved or copied. A drive
 * that can't keep it (FAT32) leaves the file unmarked.
 */
export async function markAsFromInternet(filePath: string, url: string): Promise<void> {
  const mark = `[ZoneTransfer]\r\nZoneId=${INTERNET_ZONE_ID}\r\nHostUrl=${url}\r\n`;
  try {
    await writeFile(`${filePath}:${MARK_STREAM_NAME}`, mark, "utf-8");
  } catch (error) {
    console.warn(`Could not mark "${filePath}" as a file from the internet.`, error);
  }
}
