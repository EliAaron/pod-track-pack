/** The ids of the helper programs the app fetches and runs. */
export const HELPER_PROGRAM_IDS = ["ffmpeg", "ytDlp"] as const;

/** The id of a helper program: ffmpeg (converts and tags), yt-dlp (lists and downloads from YouTube). */
export type HelperProgramId = (typeof HELPER_PROGRAM_IDS)[number];

/** Where a helper program stands. */
export type HelperProgramState = "missing" | "fetching" | "ready" | "failed";

/** A helper program as Settings shows it. */
export interface HelperProgramStatus {
  id: HelperProgramId;
  /** Its name, e.g. "ffmpeg". */
  name: string;
  /** What the app uses it for, in a few words. */
  purpose: string;
  /** "missing" until it is first needed; "failed" when fetching it failed (it is tried again when needed). */
  state: HelperProgramState;
  /** The version in use; null while the app doesn't have the program. */
  version: string | null;
  /** How far fetching is (0 to 1); null while not fetching or not known. */
  fetchedFraction: number | null;
  /** Why fetching failed, in plain words; null otherwise. */
  failureReason: string | null;
}

/** Every helper program's status, in the order Settings lists them. */
export type HelperProgramsStatus = HelperProgramStatus[];
