import { z } from "zod";
import { PlainFailure } from "../../failures/plain-failure";
import type { LibraryLocator, OtherLibrary } from "../library-kind";

/** What is kept of where a library in Google Drive is. */
const LOCATOR_SCHEMA = z.object({ folderId: z.string().min(1) });

/** Returns the id of a library's folder in Google Drive; null while it has none. */
export function readFolderId(locator: LibraryLocator): string | null {
  return LOCATOR_SCHEMA.safeParse(locator).data?.folderId ?? null;
}

/** Fails plainly when another library is in a folder of Google Drive already. */
export function requireFreeFolder(folderId: string, otherLibraries: readonly OtherLibrary[]): void {
  const libraryThere = otherLibraries.find(({ locator }) => readFolderId(locator) === folderId);
  if (libraryThere !== undefined) {
    throw new PlainFailure(`This folder is already the MP3 library "${libraryThere.name}".`);
  }
}
