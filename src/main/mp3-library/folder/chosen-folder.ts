import { z } from "zod";
import type { LibraryLocator } from "../library-kind";

/** An MP3 library's folder as the user chose it: found again on any drive by its path and its marker. */
export interface ChosenFolder {
  /** The id in the folder's marker file. */
  markerId: string;
  /** The folder's path below its drive, e.g. "Podcasts"; empty for the drive itself. */
  pathBelowDrive: string;
}

const CHOSEN_FOLDER_SCHEMA: z.ZodType<ChosenFolder, unknown> = z.object({
  markerId: z.string().min(1),
  pathBelowDrive: z.string(),
});

/** Reads the folder from what is kept of a library's place; null while none was chosen. */
export function readChosenFolder(locator: LibraryLocator): ChosenFolder | null {
  return CHOSEN_FOLDER_SCHEMA.safeParse(locator).data ?? null;
}
