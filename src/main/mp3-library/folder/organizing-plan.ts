import type { PlannedFileChanges } from "@shared/mp3-library/mp3-library";
import type { Mp3LibraryOrganizingSettings } from "@shared/mp3-library/mp3-library-settings";
import { createAlbumFolderName, LONGEST_FILE_STEM_LENGTH } from "../../downloads/episode-file-name";
import { makeSafeFileName } from "../../downloads/safe-file-name";
import { isSameName, splitRelativePath } from "../../files/windows-names";

/** The kind of sound file whose tags Organize changes, by its extension. */
const TAGGABLE_FILE_EXTENSION = ".mp3";

/** A file in the MP3 library as Organize plans for it. */
export interface FileToOrganize {
  /** Its path below the MP3 library's folder, e.g. "Health\19.12 Sleep.mp3". */
  relativePath: string;
  /** Its album tag; null when it has none. */
  albumTag: string | null;
  /** Its title tag; null when it has none. */
  titleTag: string | null;
}

/** Where a file lies and what it is called, as Organize reads it. */
interface FileLocation {
  /**
   * The folder it lies in directly in the MP3 library's folder, or below which it lies (its album's folder);
   * null for a file directly in the MP3 library's folder.
   */
  topFolderName: string | null;
  /** Its name without the extension, e.g. "19.12 Sleep". */
  stem: string;
  /** Its extension as it is written, e.g. ".mp3"; empty for none. */
  extension: string;
  /** True when Organize can change its tags. */
  isTaggable: boolean;
}

/** The parts of `PlannedFileChanges` that bring a file's folder and album tag together. */
type AlbumChanges = Pick<PlannedFileChanges, "folderName" | "albumTag">;

/** The parts of `PlannedFileChanges` that bring a file's title tag and file name together. */
type TitleChanges = Pick<PlannedFileChanges, "fileName" | "titleTag">;

const NO_ALBUM_CHANGES: AlbumChanges = { folderName: null, albumTag: null };
const NO_TITLE_CHANGES: TitleChanges = { fileName: null, titleTag: null };

/**
 * Plans what Organize changes in a file, by the organizing settings: where its folder and album tag
 * differ, and where its title tag and file name do. A file's folder is the one it lies in directly in the
 * MP3 library's folder (a folder below that one counts as its). Tags are changed in MP3 files only. Returns
 * null when the file is left as it is.
 */
export function planFileChanges(
  file: FileToOrganize,
  settings: Mp3LibraryOrganizingSettings,
): PlannedFileChanges | null {
  const location = readFileLocation(file.relativePath);
  const changes: PlannedFileChanges = {
    ...planAlbumChanges(file.albumTag, location, settings),
    ...planTitleChanges(file.titleTag, location, settings),
  };
  return Object.values(changes).some((change) => change !== null) ? changes : null;
}

function readFileLocation(relativePath: string): FileLocation {
  const parts = splitRelativePath(relativePath);
  const fileName = parts.at(-1) ?? relativePath;
  const dotIndex = fileName.lastIndexOf(".");
  const extension = dotIndex > 0 ? fileName.slice(dotIndex) : "";
  return {
    topFolderName: parts.length > 1 ? (parts[0] ?? null) : null,
    stem: fileName.slice(0, fileName.length - extension.length),
    extension,
    isTaggable: extension.toLowerCase() === TAGGABLE_FILE_EXTENSION,
  };
}

/**
 * Plans how a file's folder and album tag are brought together: a file without an album tag in a folder
 * is tagged with the folder's name (when the settings say so), and one whose album tag names another
 * folder is handled by the settings' rule. A file without an album tag directly in the MP3 library's folder
 * stays as it is.
 */
function planAlbumChanges(
  albumTag: string | null,
  { topFolderName, isTaggable }: FileLocation,
  settings: Mp3LibraryOrganizingSettings,
): AlbumChanges {
  const tagWithFolderName = (): AlbumChanges =>
    topFolderName !== null && isTaggable
      ? { folderName: null, albumTag: topFolderName }
      : NO_ALBUM_CHANGES;
  if (albumTag === null) {
    return settings.isUntaggedFileTaggedWithFolderName ? tagWithFolderName() : NO_ALBUM_CHANGES;
  }
  if (topFolderName !== null && isSameFolderName(topFolderName, albumTag)) {
    return NO_ALBUM_CHANGES;
  }
  switch (settings.folderAndAlbumRule) {
    case "moveToAlbumFolder":
      return { folderName: createAlbumFolderName(albumTag), albumTag: null };
    case "tagWithFolderName":
      return tagWithFolderName();
    case "leave":
      return NO_ALBUM_CHANGES;
  }
}

/**
 * Plans how a file's title tag and file name are brought together: a file without a title gets its file
 * name as title (when the settings say so), and one whose title differs from its file name is handled by
 * the settings' rule.
 */
function planTitleChanges(
  titleTag: string | null,
  { stem, extension, isTaggable }: FileLocation,
  settings: Mp3LibraryOrganizingSettings,
): TitleChanges {
  const titleFromFileName = (): TitleChanges =>
    isTaggable ? { fileName: null, titleTag: stem } : NO_TITLE_CHANGES;
  if (titleTag === null) {
    return settings.isUntitledFileGivenFileName ? titleFromFileName() : NO_TITLE_CHANGES;
  }
  const titleAsStem = toFileStem(titleTag);
  if (titleAsStem === toFileStem(stem)) {
    return NO_TITLE_CHANGES;
  }
  switch (settings.titleAndFileNameRule) {
    case "titleFromFileName":
      return titleFromFileName();
    case "fileNameFromTitle":
      // A title of nothing but characters a file name can't have gives no name
      return titleAsStem === ""
        ? NO_TITLE_CHANGES
        : { fileName: `${titleAsStem}${extension}`, titleTag: null };
    case "leave":
      return NO_TITLE_CHANGES;
  }
}

/** Returns true when a folder is the one the app gives an album, as Windows compares names. */
function isSameFolderName(folderName: string, albumName: string): boolean {
  // Both made safe alike, so a folder named in a way the app wouldn't name it still counts as the album's
  return isSameName(createAlbumFolderName(folderName), createAlbumFolderName(albumName));
}

/**
 * Returns a name as it is as a sound file's name, without the extension: what a title and a file name
 * are compared by (so a title with characters a file name can't have still matches its file's name).
 * Empty when nothing of it can be kept.
 */
function toFileStem(name: string): string {
  return makeSafeFileName(name, { maximumLength: LONGEST_FILE_STEM_LENGTH, fallbackName: "" });
}
