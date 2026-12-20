import type { HelperProgramId } from "@shared/helper-programs/helper-programs";

/** What fetching a helper program is given to work with. */
export interface ProgramFetchContext {
  /** Tells how far fetching is (0 to 1); null while not known. */
  reportFetchedFraction: (fetchedFraction: number | null) => void;
}

/**
 * One helper program: what Settings shows of it, where it comes from, and how its version is read. A new
 * helper program is a new definition.
 */
export interface HelperProgramDefinition {
  id: HelperProgramId;
  /** Its name, e.g. "ffmpeg". */
  name: string;
  /** What the app uses it for, in a few words. */
  purpose: string;
  /** The program's file name in the programs folder, e.g. "ffmpeg.exe". */
  fileName: string;

  /**
   * Fetches the program into a file (replacing it), checked as far as its publisher allows. Fails with a
   * `PlainFailure` whose reason the user can read.
   */
  fetchInto(targetFilePath: string, context: ProgramFetchContext): Promise<void>;

  /** Runs the program at a path and returns its version, e.g. "6.1.1". Fails when it can't be run. */
  readVersion(programPath: string): Promise<string>;

  /**
   * Says whether a newer version than the file at a path is out. Left out for a program that stays as it
   * was fetched.
   */
  isNewerVersionOut?(programPath: string, signal?: AbortSignal): Promise<boolean>;
}

/** Returns how far a download is as a fraction (0 to 1), or null while its size isn't known. */
export function toFetchedFraction(progress: {
  receivedBytes: number;
  totalBytes: number | null;
}): number | null {
  return progress.totalBytes === null
    ? null
    : Math.min(1, progress.receivedBytes / progress.totalBytes);
}
