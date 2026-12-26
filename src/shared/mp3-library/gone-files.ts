import type { FileIdentity } from "./file-key";

/**
 * What became of a file that isn't in an MP3 library, though it was there or was to come: it was deleted
 * there (in the app, or outside it, e.g. on the player itself), moved to another library by hand, or
 * deleted from the library's To send before it was sent.
 */
export const GONE_FILE_STATES = ["deleted", "moved", "declined"] as const;

/** One of the things that became of a file that isn't in an MP3 library. */
export type GoneFileState = (typeof GONE_FILE_STATES)[number];

/** A file that isn't in an MP3 library, though it was there or was to come. */
export interface GoneFile extends FileIdentity {
  state: GoneFileState;
}
