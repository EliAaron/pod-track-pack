import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** Reads and parses a JSON file. Returns undefined if the file does not exist; throws if it is not valid JSON. */
export function readJsonFile(filePath: string): unknown {
  if (!existsSync(filePath)) {
    return undefined;
  }
  return JSON.parse(readFileSync(filePath, "utf-8"));
}

/** How many times replacing a file is tried while Windows keeps it locked. */
const REPLACE_ATTEMPTS = 8;

/** Wait between two tries to replace a locked file. */
const REPLACE_RETRY_DELAY_MILLISECONDS = 25;

/** Error codes of a file that another program (e.g. an antivirus scan) holds open for a moment. */
const FILE_LOCKED_ERROR_CODES = new Set(["EPERM", "EACCES", "EBUSY"]);

/**
 * Writes a value to a file as formatted JSON, creating the folder if needed.
 * Writes to a temporary file first and then replaces the target, so a crash never leaves a half-written file.
 * Throws if the file can't be written (see `JsonFileSaver` for saving that never throws).
 */
export function writeJsonFileSafely(filePath: string, value: unknown): void {
  const temporaryFilePath = `${filePath}.tmp`;
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(temporaryFilePath, JSON.stringify(value, null, 2), "utf-8");
  replaceFile(temporaryFilePath, filePath);
}

/**
 * Renames a file over another, trying again a few times (about 0.2 s in all) while Windows refuses because
 * another program holds the target open for a moment, as an antivirus scan of a file just written does.
 */
function replaceFile(sourcePath: string, targetPath: string): void {
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(sourcePath, targetPath);
      return;
    } catch (error) {
      if (attempt >= REPLACE_ATTEMPTS || !isFileLockedError(error)) {
        throw error;
      }
      waitSynchronously(REPLACE_RETRY_DELAY_MILLISECONDS);
    }
  }
}

function isFileLockedError(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code !== undefined && FILE_LOCKED_ERROR_CODES.has(code);
}

/** Blocks for a short time (the saves are synchronous, and a few milliseconds go unnoticed). */
function waitSynchronously(milliseconds: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

/** Renames a file by adding a suffix, keeping it for inspection instead of deleting it. Returns the new path. */
export function moveFileAside(filePath: string, suffix: string): string {
  const movedFilePath = `${filePath}.${suffix}`;
  renameSync(filePath, movedFilePath);
  return movedFilePath;
}
