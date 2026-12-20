import type { HelperProgramId } from "@shared/helper-programs/helper-programs";

/** Gives the helper programs to whatever runs them. */
export interface HelperProgramProvider {
  /**
   * Returns a helper program's file, fetching the program first when the app doesn't have it yet. Fails
   * with a `PlainFailure` when it can't be fetched.
   */
  getProgramPath(programId: HelperProgramId, signal?: AbortSignal): Promise<string>;

  /**
   * Replaces a helper program with its newest version, if there is a newer one. Returns true when it was
   * replaced (so what failed with the old one is worth trying again).
   */
  updateIfNewer(programId: HelperProgramId, signal?: AbortSignal): Promise<boolean>;
}
