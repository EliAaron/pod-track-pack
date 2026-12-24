import { formatCount, formatSize } from "@/format/formats";
import { sumSizes } from "@/format/sum-sizes";
import type { ListedFile } from "./listed-file";
import { leaveOutDownloads } from "./listed-files";

/**
 * Writes how many files a list or an album has and what they take, how many more are being downloaded,
 * and how many downloads failed, e.g. "3 files · 149 MB · 2 downloading · 1 failed"; empty for no files at
 * all.
 */
export function describeListSize(files: readonly ListedFile[]): string {
  const presentFiles = leaveOutDownloads(files);
  const failedCount = files.filter((file) => file.download?.state === "failed").length;
  const downloadingCount = files.length - presentFiles.length - failedCount;
  const parts = [
    presentFiles.length > 0 &&
      `${formatCount(presentFiles.length, "file")} · ${formatSize(sumSizes(presentFiles))}`,
    downloadingCount > 0 && `${downloadingCount} downloading`,
    failedCount > 0 && `${failedCount} failed`,
  ];
  return parts.filter((part) => part !== false).join(" · ");
}
