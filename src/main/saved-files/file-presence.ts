import { stat } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Whether a file is where it was saved: "there"; "gone" (deleted, moved, or renamed); or "outOfReach",
 * where its folder can't be reached (e.g. on a drive that isn't plugged in), so nothing is known of it.
 */
type FilePresence =
  { kind: "there"; sizeBytes: number } | { kind: "gone" } | { kind: "outOfReach" };

/** Looks whether a file is where it was saved. */
export async function findFilePresence(filePath: string): Promise<FilePresence> {
  const file = await stat(filePath).catch(() => null);
  if (file?.isFile()) {
    return { kind: "there", sizeBytes: file.size };
  }
  const folder = await stat(dirname(filePath)).catch(() => null);
  return folder?.isDirectory() ? { kind: "gone" } : { kind: "outOfReach" };
}
