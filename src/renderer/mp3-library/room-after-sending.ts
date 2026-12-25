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

/** The MP3 library's room, and what files to send would make of it. */
export interface RoomAfterSending {
  usedBytes: number;
  /** How much would be used with the files sent, also where that is more than there is. */
  usedAfterBytes: number;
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

/** Returns what sending files of the given size would make of the MP3 library's room. */
export function planRoomAfterSending(
  { freeBytes, totalBytes }: { freeBytes: number; totalBytes: number },
  sizeToSendBytes: number,
): RoomAfterSending {
  const usedBytes = totalBytes - freeBytes;
  return {
    usedBytes,
    usedAfterBytes: usedBytes + sizeToSendBytes,
    missingBytes: Math.max(0, sizeToSendBytes - freeBytes),
  };
}
