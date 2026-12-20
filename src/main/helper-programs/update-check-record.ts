import type { HelperProgramId } from "@shared/helper-programs/helper-programs";
import { isPlainObject } from "@shared/json/plain-object";
import { readJsonFile, writeJsonFileSafely } from "../storage/json-file";

/** How long after a look for a newer version the next look waits. */
const UPDATE_CHECK_INTERVAL_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * Remembers, in a small file, when each helper program was last looked up for a newer version, so the
 * app looks at most once a day however often it is started.
 */
export class UpdateCheckRecord {
  constructor(private readonly filePath: string) {}

  /** Returns true when a program was never looked up, or long enough ago to look again. */
  isCheckDue(programId: HelperProgramId): boolean {
    const checkedAt = Date.parse(String(this.readCheckTimes()[programId]));
    return Number.isNaN(checkedAt) || Date.now() - checkedAt >= UPDATE_CHECK_INTERVAL_MILLISECONDS;
  }

  /** Notes that a program was looked up just now. */
  noteChecked(programId: HelperProgramId): void {
    try {
      writeJsonFileSafely(this.filePath, {
        ...this.readCheckTimes(),
        [programId]: new Date().toISOString(),
      });
    } catch (error) {
      // Not being able to note it only means looking again at the next start
      console.error("The time of the look for a newer helper program could not be saved.", error);
    }
  }

  /** Returns the stored times (ISO) by program id; nothing when the file is missing or can't be read. */
  private readCheckTimes(): Record<string, unknown> {
    try {
      const fileContent = readJsonFile(this.filePath);
      return isPlainObject(fileContent) ? fileContent : {};
    } catch {
      return {};
    }
  }
}
