import type { Mp3LibraryFile } from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import { splitRelativePath } from "../../files/windows-names";
import { planFileChanges } from "./organizing-plan";

/** A sound file found in an MP3 library's folder, with the album and title its tags give. */
export interface FoundSoundFile {
  /** Its path below the MP3 library's folder, e.g. "Health\19.12 Sleep.mp3". */
  relativePath: string;
  sizeBytes: number;
  /** The album its tags name; null when they name none (or can't be read). */
  albumTag: string | null;
  /** The title its tags give; null when they give none (or can't be read). */
  titleTag: string | null;
  /** The link of the page it came from, where its tags hold one; null otherwise. */
  pageUrl: string | null;
}

/**
 * Describes a found file as the MP3 library screen shows it: with what Organize would change in it, by the
 * organizing settings.
 */
export function describeMp3LibraryFile(
  file: FoundSoundFile,
  organizingSettings: Mp3LibraryOrganizingSettings,
): Mp3LibraryFile {
  return {
    relativePath: file.relativePath,
    name: splitRelativePath(file.relativePath).at(-1) ?? file.relativePath,
    albumTag: file.albumTag,
    titleTag: file.titleTag,
    pageUrl: file.pageUrl,
    plannedChanges: planFileChanges(file, organizingSettings),
    sizeBytes: file.sizeBytes,
  };
}
