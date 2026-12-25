import type { Download } from "@shared/downloads/download";
import type { CopyingFile } from "@shared/mp3-library/mp3-library";

/** A file to send, as far as the room it takes: one that waits, or a download whose file is still to come. */
export interface SizedFileToSend {
  /** Its path below the waiting folder; empty for a download. */
  relativePath: string;
  sizeBytes: number;
  download?: Pick<Download, "state" | "estimatedSizeBytes">;
}

/** How much files to send take together. */
export interface SizeToSend {
  sizeBytes: number;
  /** True when downloads are among them, whose files' sizes are only estimated. */
  isEstimated: boolean;
}

/** What files to send leave of the MP3 library's free space. */
export interface RoomAfterSending {
  /** How much is free with the files sent; 0 when they don't fit. */
  freeBytes: number;
  /** How much is missing for all of the files; 0 when they fit. */
  missingBytes: number;
}

/**
 * Returns how much files to send still take in the MP3 library. Failed downloads bring no file, and what
 * is already copied of the file being copied is in the MP3 library.
 */
export function measureFilesToSend(
  files: readonly SizedFileToSend[],
  copyingFile: Pick<CopyingFile, "relativePath" | "copiedBytes"> | null,
): SizeToSend {
  const comingFiles = files.filter((file) => file.download?.state !== "failed");
  const sizeBytes = comingFiles.reduce((sum, file) => sum + measureFile(file, copyingFile), 0);
  return { sizeBytes, isEstimated: comingFiles.some((file) => file.download !== undefined) };
}

function measureFile(
  { relativePath, sizeBytes, download }: SizedFileToSend,
  copyingFile: Pick<CopyingFile, "relativePath" | "copiedBytes"> | null,
): number {
  if (download) {
    return download.estimatedSizeBytes ?? 0;
  }
  const copiedBytes = copyingFile?.relativePath === relativePath ? copyingFile.copiedBytes : 0;
  return Math.max(0, sizeBytes - copiedBytes);
}

/** Returns what files that take the given size leave of the MP3 library's free space. */
export function planRoomAfterSending(freeBytes: number, sizeToSendBytes: number): RoomAfterSending {
  return {
    freeBytes: Math.max(0, freeBytes - sizeToSendBytes),
    missingBytes: Math.max(0, sizeToSendBytes - freeBytes),
  };
}
