import { randomUUID } from "node:crypto";
import { readdir, stat } from "node:fs/promises";
import { extname, join, parse } from "node:path";
import type { SavedFile, SavedFileForm } from "@shared/saved-files/saved-files-ipc";

/** What the files saved before the list was kept were, by their extensions. */
const FORMS_BY_EXTENSION: ReadonlyMap<string, SavedFileForm> = new Map([
  [".mp3", "mp3File"],
  [".m4a", "originalAudio"],
  [".webm", "originalAudio"],
  [".opus", "originalAudio"],
  [".ogg", "originalAudio"],
  [".mp4", "video"],
]);

/**
 * Finds the files the app saved before it kept a list of them, in its own folders: every sound and video
 * file directly in them, named by its file name and dated by its last change, the earliest first.
 */
export async function findEarlierSavedFiles(folderPaths: readonly string[]): Promise<SavedFile[]> {
  const filesByFolder = await Promise.all(folderPaths.map(listSavedFiles));
  return filesByFolder.flat().sort((first, second) => first.savedAt.localeCompare(second.savedAt));
}

async function listSavedFiles(folderPath: string): Promise<SavedFile[]> {
  const fileNames = await readdir(folderPath).catch(() => []);
  const files = await Promise.all(
    fileNames.map((fileName) => describeFile(join(folderPath, fileName))),
  );
  return files.filter((file) => file !== null);
}

/** Describes a file by what can be told from outside it; null for one the app wouldn't have saved. */
async function describeFile(filePath: string): Promise<SavedFile | null> {
  const extension = extname(filePath).toLowerCase();
  const form = FORMS_BY_EXTENSION.get(extension);
  const file = await stat(filePath).catch(() => null);
  if (form === undefined || !file?.isFile()) {
    return null;
  }
  return {
    id: randomUUID(),
    title: parse(filePath).name,
    pageUrl: null,
    form,
    formatLabel: extension.slice(1).toUpperCase(),
    filePath,
    sizeBytes: file.size,
    savedAt: file.mtime.toISOString(),
  };
}
